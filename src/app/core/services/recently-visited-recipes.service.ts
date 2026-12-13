import { Injectable, inject } from '@angular/core';
import { Observable, from, map } from 'rxjs';
import { RecentlyVisitedRecipesResponseDto } from '../../../../shared/contracts/types';
import { SupabaseService } from './supabase.service';

/**
 * Serwis sekcji „Ostatnio odwiedzane przepisy” (GET /recipes/recently-visited).
 * Bez pamięci podręcznej: każde wywołanie pobiera aktualną historię.
 *
 * UWAGA: Działa WYŁĄCZNIE przez Edge Functions (supabase.functions.invoke).
 */
@Injectable({
    providedIn: 'root',
})
export class RecentlyVisitedRecipesService {
    private readonly supabase = inject(SupabaseService);

    getRecentlyVisited(): Observable<RecentlyVisitedRecipesResponseDto> {
        return from(
            this.supabase.functions.invoke<RecentlyVisitedRecipesResponseDto>(
                'recipes/recently-visited',
                { method: 'GET' },
            ),
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(
                        response.error.message ||
                            'Błąd pobierania ostatnio odwiedzanych przepisów',
                    );
                }

                return response.data ?? { recent: [], frequent: [] };
            }),
        );
    }
}
