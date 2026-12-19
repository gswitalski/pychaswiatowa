-- PS-67: subscription lifecycle, webhook synchronization and expiry safety net.

alter table public.subscriptions
    add column if not exists payment_failed_email_sent_at timestamptz,
    add column if not exists winback_email_sent_at timestamptz;

create or replace function public.billing_renew_subscription(
    p_provider_subscription_id text,
    p_period_start timestamptz,
    p_period_end timestamptz,
    p_payment jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_subscription public.subscriptions%rowtype;
    v_previous_role text;
    v_payment_id bigint;
    v_role_changed boolean := false;
    v_payment_intent_id text := nullif(p_payment ->> 'provider_payment_intent_id', '');
    v_invoice_id text := nullif(p_payment ->> 'provider_invoice_id', '');
begin
    if nullif(p_provider_subscription_id, '') is null
        or p_period_end <= p_period_start
        or p_payment is null
    then
        raise exception 'VALIDATION_ERROR: Invalid billing renewal payload';
    end if;

    select s.* into v_subscription
    from public.subscriptions s
    where s.provider_subscription_id = p_provider_subscription_id
    for update;
    if not found then
        raise exception 'NOT_FOUND: Subscription not found';
    end if;

    perform pg_advisory_xact_lock(hashtextextended('billing:' || v_subscription.user_id::text, 0));

    if v_subscription.status = 'expired' then
        return jsonb_build_object(
            'result', 'ignored_expired',
            'role_changed', false,
            'subscription_id', v_subscription.id,
            'user_id', v_subscription.user_id
        );
    end if;

    if exists (
        select 1 from public.subscription_payments sp
        where (v_payment_intent_id is not null and sp.provider_payment_intent_id = v_payment_intent_id)
           or (v_invoice_id is not null and sp.provider_invoice_id = v_invoice_id)
    ) then
        return jsonb_build_object('result', 'already_processed', 'role_changed', false);
    end if;

    update public.subscriptions
    set status = 'active',
        current_period_start = p_period_start,
        current_period_end = p_period_end,
        canceled_at = null
    where id = v_subscription.id;

    insert into public.subscription_payments (
        user_id, subscription_id, plan_id, payment_method_type, amount_gross,
        currency, status, provider_session_id, provider_payment_intent_id,
        provider_invoice_id, document_number, document_url, document_pdf_url, paid_at
    )
    values (
        v_subscription.user_id, v_subscription.id, v_subscription.plan_id,
        v_subscription.payment_method_type, (p_payment ->> 'amount_gross')::integer,
        coalesce(p_payment ->> 'currency', 'PLN'), 'paid',
        p_payment ->> 'provider_session_id', v_payment_intent_id, v_invoice_id,
        nullif(p_payment ->> 'document_number', ''),
        nullif(p_payment ->> 'document_url', ''),
        nullif(p_payment ->> 'document_pdf_url', ''),
        (p_payment ->> 'paid_at')::timestamptz
    )
    returning id into v_payment_id;

    select coalesce(au.raw_app_meta_data ->> 'app_role', 'user')
    into v_previous_role
    from auth.users au
    where au.id = v_subscription.user_id and au.deleted_at is null;
    if not found then
        raise exception 'NOT_FOUND: User not found';
    end if;

    if v_previous_role <> 'admin' and v_previous_role <> 'premium' then
        update auth.users au
        set raw_app_meta_data = jsonb_set(coalesce(au.raw_app_meta_data, '{}'::jsonb),
            '{app_role}', '"premium"'::jsonb), updated_at = now()
        where au.id = v_subscription.user_id;
        v_role_changed := true;
    end if;

    return jsonb_build_object(
        'result', 'renewed',
        'role_changed', v_role_changed,
        'payment_id', v_payment_id,
        'subscription_id', v_subscription.id,
        'user_id', v_subscription.user_id
    );
end;
$$;

create or replace function public.billing_cancel_subscription(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype;
begin
    perform pg_advisory_xact_lock(hashtextextended('billing:' || p_user_id::text, 0));
    select * into v_subscription from public.subscriptions
    where user_id = p_user_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Paid subscription not found'; end if;
    if v_subscription.status = 'past_due' then
        raise exception 'INVALID_SUBSCRIPTION_STATE: Past due subscriptions cannot be canceled';
    end if;
    if v_subscription.status in ('expired', 'trialing') then
        raise exception 'INVALID_SUBSCRIPTION_STATE: Subscription cannot be canceled';
    end if;
    if v_subscription.auto_renew = false then
        return jsonb_build_object('result', 'already_canceled', 'subscription', to_jsonb(v_subscription));
    end if;
    update public.subscriptions set auto_renew = false, canceled_at = now(), status = 'canceled'
    where id = v_subscription.id;
    select * into v_subscription from public.subscriptions where id = v_subscription.id;
    return jsonb_build_object('result', 'canceled', 'subscription', to_jsonb(v_subscription));
end;
$$;

create or replace function public.billing_resume_subscription(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype;
begin
    perform pg_advisory_xact_lock(hashtextextended('billing:' || p_user_id::text, 0));
    select * into v_subscription from public.subscriptions where user_id = p_user_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Paid subscription not found'; end if;
    if v_subscription.current_period_end <= now() then
        raise exception 'INVALID_SUBSCRIPTION_STATE: Subscription period has ended';
    end if;
    if v_subscription.status = 'past_due' then
        raise exception 'INVALID_SUBSCRIPTION_STATE: Past due subscriptions cannot be resumed';
    end if;
    if v_subscription.auto_renew then
        return jsonb_build_object('result', 'already_active', 'subscription', to_jsonb(v_subscription));
    end if;
    update public.subscriptions set auto_renew = true, canceled_at = null, status = 'active'
    where id = v_subscription.id;
    select * into v_subscription from public.subscriptions where id = v_subscription.id;
    return jsonb_build_object('result', 'resumed', 'subscription', to_jsonb(v_subscription));
end;
$$;

create or replace function public.billing_mark_invoice_payment_failed(p_provider_subscription_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype; v_email boolean;
begin
    select * into v_subscription from public.subscriptions
    where provider_subscription_id = p_provider_subscription_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Subscription not found'; end if;
    v_email := v_subscription.payment_failed_email_sent_at is null;
    update public.subscriptions
    set status = case when status in ('expired', 'canceled') then status else 'past_due' end,
        payment_failed_email_sent_at = coalesce(payment_failed_email_sent_at, now())
    where id = v_subscription.id;
    return jsonb_build_object('user_id', v_subscription.user_id, 'email_required', v_email,
        'subscription_id', v_subscription.id);
end;
$$;

create or replace function public.billing_sync_subscription(
    p_provider_subscription_id text, p_status text, p_auto_renew boolean,
    p_period_start timestamptz, p_period_end timestamptz, p_canceled_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype;
begin
    select * into v_subscription from public.subscriptions
    where provider_subscription_id = p_provider_subscription_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Subscription not found'; end if;
    if v_subscription.status = 'canceled' and v_subscription.auto_renew = false
       and p_auto_renew then
        p_auto_renew := false;
        p_status := 'canceled';
    end if;
    update public.subscriptions set
        status = case when p_status in ('active','past_due','canceled','expired','trialing')
            then p_status else status end,
        auto_renew = p_auto_renew, current_period_start = p_period_start,
        current_period_end = p_period_end, canceled_at = p_canceled_at
    where id = v_subscription.id and status <> 'expired';
    return jsonb_build_object('user_id', v_subscription.user_id, 'status', p_status);
end;
$$;

create or replace function public.billing_mark_subscription_deleted(p_provider_subscription_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype; v_email boolean;
begin
    select * into v_subscription from public.subscriptions
    where provider_subscription_id = p_provider_subscription_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Subscription not found'; end if;
    update public.subscriptions set status = 'expired', auto_renew = false
    where id = v_subscription.id and status <> 'expired';
    v_email := v_subscription.status = 'past_due' and v_subscription.winback_email_sent_at is null;
    if v_email then
        update public.subscriptions set winback_email_sent_at = now() where id = v_subscription.id;
    end if;
    update auth.users set raw_app_meta_data = jsonb_set(coalesce(raw_app_meta_data, '{}'::jsonb),
        '{app_role}', '"user"'::jsonb), updated_at = now()
    where id = v_subscription.user_id
      and coalesce(raw_app_meta_data ->> 'app_role', 'user') = 'premium';
    return jsonb_build_object('user_id', v_subscription.user_id, 'was_past_due', v_subscription.status = 'past_due',
        'email_required', v_email);
end;
$$;

drop function if exists public.billing_expire_subscriptions(integer);

create function public.billing_expire_subscriptions(
    p_grace_days integer default 3,
    p_skip_user_ids uuid[] default '{}'::uuid[]
)
returns table (user_id uuid, was_past_due boolean, winback_email_required boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype;
begin
    if p_grace_days is null or p_grace_days < 0 then
        raise exception 'VALIDATION_ERROR: Grace period cannot be negative';
    end if;
    for v_subscription in
        select s.* from public.subscriptions s
        where (
            (s.status = 'canceled' and s.current_period_end < now())
            or (s.status in ('active', 'past_due')
                and s.current_period_end + make_interval(days => p_grace_days) < now())
        )
        and not (s.user_id = any(coalesce(p_skip_user_ids, '{}'::uuid[])))
        order by s.user_id
    loop
        perform pg_advisory_xact_lock(hashtextextended('billing:' || v_subscription.user_id::text, 0));
        update public.subscriptions set status = 'expired', auto_renew = false,
            winback_email_sent_at = case when v_subscription.status = 'past_due'
                then coalesce(winback_email_sent_at, now()) else winback_email_sent_at end
        where id = v_subscription.id and status = v_subscription.status;
        if found then
            user_id := v_subscription.user_id;
            was_past_due := v_subscription.status = 'past_due';
            winback_email_required := was_past_due and v_subscription.winback_email_sent_at is null;
        update auth.users set raw_app_meta_data = jsonb_set(coalesce(raw_app_meta_data, '{}'::jsonb),
                '{app_role}', '"user"'::jsonb), updated_at = now()
            where id = v_subscription.user_id
              and coalesce(raw_app_meta_data ->> 'app_role', 'user') = 'premium';
            return next;
        end if;
    end loop;
end;
$$;

revoke all on function public.billing_cancel_subscription(uuid) from public, anon, authenticated;
revoke all on function public.billing_renew_subscription(text,timestamptz,timestamptz,jsonb)
    from public, anon, authenticated;
revoke all on function public.billing_resume_subscription(uuid) from public, anon, authenticated;
revoke all on function public.billing_mark_invoice_payment_failed(text) from public, anon, authenticated;
revoke all on function public.billing_sync_subscription(text,text,boolean,timestamptz,timestamptz,timestamptz) from public, anon, authenticated;
revoke all on function public.billing_mark_subscription_deleted(text) from public, anon, authenticated;
revoke all on function public.billing_expire_subscriptions(integer, uuid[]) from public, anon, authenticated;
grant execute on function public.billing_cancel_subscription(uuid) to service_role;
grant execute on function public.billing_renew_subscription(text,timestamptz,timestamptz,jsonb)
    to service_role;
grant execute on function public.billing_resume_subscription(uuid) to service_role;
grant execute on function public.billing_mark_invoice_payment_failed(text) to service_role;
grant execute on function public.billing_sync_subscription(text,text,boolean,timestamptz,timestamptz,timestamptz) to service_role;
grant execute on function public.billing_mark_subscription_deleted(text) to service_role;
grant execute on function public.billing_expire_subscriptions(integer, uuid[]) to service_role;

do $$
declare
    v_function regprocedure;
begin
    foreach v_function in array array[
        'public.billing_cancel_subscription(uuid)'::regprocedure,
        'public.billing_renew_subscription(text,timestamptz,timestamptz,jsonb)'::regprocedure,
        'public.billing_resume_subscription(uuid)'::regprocedure,
        'public.billing_mark_invoice_payment_failed(text)'::regprocedure,
        'public.billing_sync_subscription(text,text,boolean,timestamptz,timestamptz,timestamptz)'::regprocedure,
        'public.billing_mark_subscription_deleted(text)'::regprocedure,
        'public.billing_expire_subscriptions(integer,uuid[])'::regprocedure
    ]
    loop
        if has_function_privilege('anon', v_function, 'execute')
            or has_function_privilege('authenticated', v_function, 'execute') then
            raise exception 'PS-67 ACL violation for %', v_function;
        end if;
        if not has_function_privilege('service_role', v_function, 'execute') then
            raise exception 'PS-67 service_role grant missing for %', v_function;
        end if;
    end loop;
end;
$$;
