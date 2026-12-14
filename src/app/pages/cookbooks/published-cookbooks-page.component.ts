import {
    ChangeDetectionStrategy,
    Component,
    inject,
    OnInit,
    signal,
} from '@angular/core';
import { take } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { PublicCookbookCardDto } from '../../../../shared/contracts/types';
import { PublicCookbookService } from '../../core/services/public-cookbook.service';
import { PublicCookbookCardComponent } from '../../shared/components/public-cookbook-card/public-cookbook-card.component';

@Component({
    selector: 'pych-published-cookbooks-page',
    standalone: true,
    imports: [MatButtonModule, PublicCookbookCardComponent],
    templateUrl: './published-cookbooks-page.component.html',
    styleUrl: './published-cookbooks-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublishedCookbooksPageComponent implements OnInit {
    private readonly service = inject(PublicCookbookService);

    readonly loading = signal(true);
    readonly error = signal(false);
    readonly cookbooks = signal<PublicCookbookCardDto[] | null>(null);

    public ngOnInit(): void {
        this.load();
    }

    public retry(): void {
        this.load();
    }

    private load(): void {
        this.loading.set(true);
        this.error.set(false);
        this.service.getPublishedCookbooks().pipe(take(1)).subscribe({
            next: (cookbooks) => {
                this.cookbooks.set(cookbooks);
                this.loading.set(false);
            },
            error: () => {
                this.error.set(true);
                this.loading.set(false);
            },
        });
    }
}
