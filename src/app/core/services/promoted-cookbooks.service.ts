import { Injectable, inject } from '@angular/core';
import { Observable, from, map } from 'rxjs';
import {
    PublicPromotedCookbooksResponseDto,
} from '../../../../shared/contracts/types';
import { SupabaseService } from './supabase.service';

@Injectable({
    providedIn: 'root',
})
export class PromotedCookbooksService {
    private readonly supabase = inject(SupabaseService);

    getPromotedCookbooks(): Observable<PublicPromotedCookbooksResponseDto> {
        return from(
            this.supabase.functions.invoke<PublicPromotedCookbooksResponseDto>(
                'public/cookbooks/promoted',
                { method: 'GET' },
            ),
        ).pipe(
            map((response) => {
                if (response.error) {
                    throw new Error(
                        response.error.message || 'Błąd pobierania polecanych książek kucharskich',
                    );
                }

                return response.data ?? { data: [] };
            }),
        );
    }
}
