import { Injectable, inject } from '@angular/core';
import { Observable, from, map } from 'rxjs';

import type {
    ApiError,
    CustomerPortalResponseDto,
    GetBillingPaymentsResponseDto,
} from '../../../../shared/contracts/types';
import { SupabaseService } from './supabase.service';

@Injectable({
    providedIn: 'root',
})
export class BillingService {
    private readonly supabase = inject(SupabaseService);

    getPayments(limit = 20): Observable<GetBillingPaymentsResponseDto> {
        return from(
            this.supabase.functions.invoke<GetBillingPaymentsResponseDto>(
                `billing/payments?limit=${encodeURIComponent(limit.toString())}`,
                {
                    method: 'GET',
                },
            ),
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw this.mapError(response.error);
                }

                if (!response.data) {
                    throw this.mapError({ message: 'Nie otrzymano historii płatności.' }, 500);
                }

                return response.data;
            }),
        );
    }

    cancelSubscription(): Observable<void> {
        return this.invokeMutation('billing/subscription/cancel');
    }

    resumeSubscription(): Observable<void> {
        return this.invokeMutation('billing/subscription/resume');
    }

    createCustomerPortal(): Observable<CustomerPortalResponseDto> {
        return from(
            this.supabase.functions.invoke<CustomerPortalResponseDto>(
                'billing/subscription/customer-portal',
                { method: 'POST' },
            ),
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw this.mapError(response.error, 'Nie udało się otworzyć portalu płatności.');
                }

                if (!response.data?.url) {
                    throw this.mapError(
                        { message: 'Nie otrzymano adresu portalu płatności.' },
                        'Nie udało się otworzyć portalu płatności.',
                    );
                }

                return response.data;
            }),
        );
    }

    private invokeMutation(path: string): Observable<void> {
        return from(this.supabase.functions.invoke(path, { method: 'POST' })).pipe(
            map((response) => {
                if (response.error) {
                    throw this.mapError(response.error, 'Nie udało się zmienić subskrypcji.');
                }
            }),
        );
    }

    private mapError(error: unknown, fallbackMessageOrStatus: string | number = 500): ApiError {
        const fallbackStatus =
            typeof fallbackMessageOrStatus === 'number' ? fallbackMessageOrStatus : 500;
        const fallbackMessage =
            typeof fallbackMessageOrStatus === 'string'
                ? fallbackMessageOrStatus
                : 'Nie udało się pobrać historii płatności.';
        if (!error || typeof error !== 'object') {
            return {
                message: fallbackMessage,
                status: fallbackStatus,
            };
        }

        const errorRecord = error as Record<string, unknown>;
        const context = errorRecord['context'];
        const contextStatus =
            context && typeof context === 'object'
                ? (context as Record<string, unknown>)['status']
                : undefined;
        const message =
            typeof errorRecord['message'] === 'string' && errorRecord['message'].trim().length > 0
                ? errorRecord['message']
                : fallbackMessage;
        const status =
            typeof contextStatus === 'number'
                ? contextStatus
                : typeof errorRecord['status'] === 'number'
                  ? errorRecord['status']
                  : fallbackStatus;

        return { message, status };
    }
}
