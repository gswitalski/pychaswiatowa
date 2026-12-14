import { Injectable, inject } from '@angular/core';
import { Observable, from, map } from 'rxjs';
import {
    PublicCookbookCardDto,
    PublicCookbookDetailDto,
    PublicCookbooksResponseDto,
} from '../../../../shared/contracts/types';
import { SupabaseService } from './supabase.service';

export interface PublicCookbookApiError extends Error {
    status: number;
}

@Injectable({
    providedIn: 'root',
})
export class PublicCookbookService {
    private readonly supabase = inject(SupabaseService);

    public getPublishedCookbooks(): Observable<PublicCookbookCardDto[]> {
        return from(
            this.supabase.functions.invoke<PublicCookbooksResponseDto>('public/cookbooks', {
                method: 'GET',
            }),
        ).pipe(
            map((response) => {
                if (response.error || !response.data) {
                    throw this.toApiError(response.error ?? {
                        message: 'Nie udało się pobrać książek',
                        status: 500,
                    });
                }

                return response.data.data;
            }),
        );
    }

    public getCookbook(id: number): Observable<PublicCookbookDetailDto> {
        return from(
            this.supabase.functions.invoke<PublicCookbookDetailDto>(`public/cookbooks/${id}`, {
                method: 'GET',
            }),
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw this.toApiError(response.error);
                }

                if (!response.data) {
                    throw this.toApiError({
                        message: 'Nie znaleziono książki',
                        status: 404,
                    });
                }

                return response.data;
            }),
        );
    }

    private toApiError(error: {
        message?: string;
        status?: number;
        context?: { status?: number };
    }): PublicCookbookApiError {
        const apiError = new Error(error.message || 'Nie udało się pobrać książki') as PublicCookbookApiError;
        apiError.status = error.status ?? error.context?.status ?? this.inferStatus(error.message);
        return apiError;
    }

    private inferStatus(message?: string): number {
        const normalized = message?.toLowerCase() ?? '';
        return normalized.includes('not found') || normalized.includes('nie znaleziono') ? 404 : 500;
    }
}
