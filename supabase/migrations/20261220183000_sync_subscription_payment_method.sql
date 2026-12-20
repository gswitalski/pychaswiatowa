-- Sync subscriptions.payment_method_type from Stripe default payment method.

drop function if exists public.billing_sync_subscription(text, text, boolean, timestamptz, timestamptz, timestamptz);

create function public.billing_sync_subscription(
    p_provider_subscription_id text,
    p_status text,
    p_auto_renew boolean,
    p_period_start timestamptz,
    p_period_end timestamptz,
    p_canceled_at timestamptz,
    p_payment_method_type text default null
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
        current_period_end = p_period_end, canceled_at = p_canceled_at,
        payment_method_type = case
            when p_payment_method_type in ('card', 'blik') then p_payment_method_type
            else payment_method_type
        end
    where id = v_subscription.id and status <> 'expired';
    return jsonb_build_object('user_id', v_subscription.user_id, 'status', p_status);
end;
$$;

create function public.billing_sync_payment_method(
    p_user_id uuid,
    p_payment_method_type text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_subscription public.subscriptions%rowtype;
begin
    if p_user_id is null or p_payment_method_type not in ('card', 'blik') then
        raise exception 'VALIDATION_ERROR: Invalid payment method payload';
    end if;

    select * into v_subscription from public.subscriptions
    where user_id = p_user_id for update;
    if not found then raise exception 'SUBSCRIPTION_NOT_FOUND: Subscription not found'; end if;

    update public.subscriptions
    set payment_method_type = p_payment_method_type
    where id = v_subscription.id and status <> 'expired';

    return jsonb_build_object(
        'user_id', v_subscription.user_id,
        'payment_method_type', p_payment_method_type
    );
end;
$$;

revoke all on function public.billing_sync_subscription(text, text, boolean, timestamptz, timestamptz, timestamptz, text)
    from public, anon, authenticated;
revoke all on function public.billing_sync_payment_method(uuid, text)
    from public, anon, authenticated;
grant execute on function public.billing_sync_subscription(text, text, boolean, timestamptz, timestamptz, timestamptz, text)
    to service_role;
grant execute on function public.billing_sync_payment_method(uuid, text)
    to service_role;

do $$
declare
    v_function regprocedure;
begin
    foreach v_function in array array[
        'public.billing_sync_subscription(text,text,boolean,timestamptz,timestamptz,timestamptz,text)'::regprocedure,
        'public.billing_sync_payment_method(uuid,text)'::regprocedure
    ]
    loop
        if has_function_privilege('anon', v_function, 'execute')
            or has_function_privilege('authenticated', v_function, 'execute') then
            raise exception 'ACL violation for %', v_function;
        end if;
        if not has_function_privilege('service_role', v_function, 'execute') then
            raise exception 'service_role grant missing for %', v_function;
        end if;
    end loop;
end;
$$;
