import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
    selector: 'pych-cooking-guest-redirect-page',
    standalone: true,
    template: '',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CookingGuestRedirectPageComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    ngOnInit(): void {
        const id = this.route.snapshot.paramMap.get('id');
        const slug = this.route.snapshot.paramMap.get('slug') ?? 'przepis';
        if (!id) {
            return;
        }

        void this.router.navigate(['/explore/recipes', `${id}-${slug}`, 'cooking'], {
            queryParams: this.route.snapshot.queryParams,
            replaceUrl: true,
        });
    }
}
