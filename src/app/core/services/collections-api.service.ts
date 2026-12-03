import { Injectable, inject } from '@angular/core';
import { Observable, Subject, from, map, tap } from 'rxjs';
import { SupabaseService } from './supabase.service';
import {
    CollectionListItemDto,
    CollectionDetailDto,
    CreateCollectionCommand,
    GetCollectionRecipesResponseDto,
    SetCollectionFavoriteCommand,
    SetCollectionCoverCommand,
    UpdateCollectionCommand,
} from '../../../../shared/contracts/types';

@Injectable({
    providedIn: 'root',
})
export class CollectionsApiService {
    private readonly supabase = inject(SupabaseService);
    readonly collectionCoverUpdated = new Subject<CollectionListItemDto>();

    /**
     * Pobiera listę kolekcji użytkownika
     * GET /collections
     */
    getCollections(): Observable<CollectionListItemDto[]> {
        return from(
            this.supabase.functions.invoke<CollectionListItemDto[]>('collections', {
                method: 'GET',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
                return response.data ?? [];
            })
        );
    }

    /**
     * Tworzy nową kolekcję
     * POST /collections
     */
    createCollection(
        command: CreateCollectionCommand
    ): Observable<CollectionListItemDto> {
        return from(
            this.supabase.functions.invoke<CollectionListItemDto>('collections', {
                method: 'POST',
                body: command,
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
                if (!response.data) {
                    throw new Error('Nie udało się utworzyć kolekcji');
                }
                return response.data;
            })
        );
    }

    /**
     * Aktualizuje istniejącą kolekcję
     * PUT /collections/{id}
     */
    updateCollection(
        id: number,
        command: UpdateCollectionCommand
    ): Observable<CollectionListItemDto> {
        return from(
            this.supabase.functions.invoke<CollectionListItemDto>(`collections/${id}`, {
                method: 'PUT',
                body: command,
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
                if (!response.data) {
                    throw new Error('Nie udało się zaktualizować kolekcji');
                }
                return response.data;
            })
        );
    }

    /**
     * Ustawia stan ulubionej kolekcji
     * PUT /collections/{id}/favorite
     */
    setCollectionFavorite(
        id: number,
        command: SetCollectionFavoriteCommand
    ): Observable<CollectionListItemDto> {
        return from(
            this.supabase.functions.invoke<CollectionListItemDto>(
                `collections/${id}/favorite`,
                {
                    method: 'PUT',
                    body: command,
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(response.error.message) as Error & {
                        status?: number;
                    };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }
                if (!response.data) {
                    const error = new Error('Nie udało się zapisać ulubionej kolekcji') as Error & {
                        status?: number;
                    };
                    error.status = 500;
                    throw error;
                }
                return response.data;
            })
        );
    }

    /**
     * Ustawia przepis jako okładkę kolekcji
     * PUT /collections/{id}/cover
     */
    setCollectionCover(
        id: number,
        command: SetCollectionCoverCommand
    ): Observable<CollectionListItemDto> {
        return from(
            this.supabase.functions.invoke<CollectionListItemDto>(
                `collections/${id}/cover`,
                {
                    method: 'PUT',
                    body: command,
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(response.error.message) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) ?? 500;
                    throw error;
                }
                if (!response.data) {
                    throw new Error('Nie udało się ustawić okładki kolekcji');
                }
                return response.data;
            }),
            tap((collection) => this.collectionCoverUpdated.next(collection))
        );
    }

    /**
     * Usuwa kolekcję
     * DELETE /collections/{id}
     */
    deleteCollection(id: number): Observable<void> {
        return from(
            this.supabase.functions.invoke(`collections/${id}`, {
                method: 'DELETE',
            })
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
            })
        );
    }

    /**
     * Pobiera listę przepisów w kolekcji (na potrzeby sidebara)
     * GET /collections/{id}/recipes
     * @param collectionId - ID kolekcji
     * @param limit - Limit techniczny (domyślnie 500)
     * @param sort - Pole sortowania (domyślnie 'name.asc')
     */
    getCollectionRecipesForSidebar(
        collectionId: number,
        limit = 500,
        sort = 'name.asc'
    ): Observable<GetCollectionRecipesResponseDto> {
        const queryParams = new URLSearchParams();
        queryParams.append('limit', limit.toString());
        queryParams.append('sort', sort);

        return from(
            this.supabase.functions.invoke<GetCollectionRecipesResponseDto>(
                `collections/${collectionId}/recipes?${queryParams.toString()}`,
                {
                    method: 'GET',
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    const error = new Error(response.error.message) as Error & { status?: number };
                    error.status = this.extractStatusFromError(response.error) || 500;
                    throw error;
                }
                if (!response.data) {
                    throw new Error('Nie znaleziono kolekcji');
                }
                return response.data;
            })
        );
    }

    /**
     * Pobiera szczegóły kolekcji wraz z pełną listą przepisów (batch, bez paginacji UI)
     * GET /collections/{id}
     * @param id - ID kolekcji
     * @param limit - Limit techniczny (domyślnie 500)
     * @param sort - Pole sortowania (domyślnie 'created_at.desc')
     */
    getCollectionDetails(
        id: number,
        limit = 500,
        sort = 'created_at.desc'
    ): Observable<CollectionDetailDto> {
        const queryParams = new URLSearchParams();
        queryParams.append('limit', limit.toString());
        queryParams.append('sort', sort);

        return from(
            this.supabase.functions.invoke<CollectionDetailDto>(
                `collections/${id}?${queryParams.toString()}`,
                {
                    method: 'GET',
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
                if (!response.data) {
                    throw new Error('Nie znaleziono kolekcji');
                }
                return response.data;
            })
        );
    }

    /**
     * Usuwa przepis z kolekcji
     * DELETE /collections/{collectionId}/recipes/{recipeId}
     */
    removeRecipeFromCollection(
        collectionId: number,
        recipeId: number
    ): Observable<void> {
        return from(
            this.supabase.functions.invoke(
                `collections/${collectionId}/recipes/${recipeId}`,
                {
                    method: 'DELETE',
                }
            )
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(response.error.message);
                }
            })
        );
    }

    private extractStatusFromError(error: {
        message?: string;
        status?: number;
        context?: { status?: number };
    }): number | null {
        if (error.status) return error.status;
        if (error.context?.status) return error.context.status;
        const match = error.message?.match(/\b(400|401|403|404|500)\b/);
        if (match) return Number(match[1]);
        if (error.message?.toLowerCase().includes('not found')) return 404;
        return null;
    }
}
