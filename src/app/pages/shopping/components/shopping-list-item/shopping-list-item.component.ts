import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    HostListener,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatListModule } from '@angular/material/list';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
    ShoppingListGroupedItemVm,
    ShoppingListRecipeSourceVm,
} from '../../../../core/services/shopping-list.service';

/**
 * Pojedynczy wiersz listy zakupów.
 * Zapewnia:
 * - checkbox "posiadane" (is_owned)
 * - prezentację treści (RECIPE: name + amount/unit, MANUAL: text)
 * - akcję usunięcia (MANUAL oraz RECIPE)
 */
@Component({
    selector: 'pych-shopping-list-item',
    standalone: true,
    imports: [
        MatListModule,
        MatCheckboxModule,
        MatIconModule,
        MatButtonModule,
        MatProgressSpinnerModule,
        RouterLink,
    ],
    templateUrl: './shopping-list-item.component.html',
    styleUrl: './shopping-list-item.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingListItemComponent {
    private readonly elementRef = inject(ElementRef<HTMLElement>);

    /** Pozycja listy */
    item = input.required<ShoppingListGroupedItemVm>();

    /** Czy trwa toggle */
    isToggling = input<boolean>(false);

    /** Czy trwa usuwanie */
    isDeleting = input<boolean>(false);

    /** Event emitowany przy zmianie checkboxa */
    toggleOwned = output<{ groupKey: string; next: boolean }>();

    /** Event emitowany przy usunięciu ręcznej pozycji */
    deleteManual = output<number>();

    /** Event emitowany przy usunięciu grupy z przepisów */
    deleteRecipeGroup = output<string>();

    readonly sourcesOpen = signal(false);
    readonly sourcesPinned = signal(false);

    /**
     * Obsługuje zmianę checkboxa
     */
    onCheckboxChange(checked: boolean): void {
        this.toggleOwned.emit({
            groupKey: this.item().groupKey,
            next: checked,
        });
    }

    /**
     * Obsługuje kliknięcie przycisku usuwania
     */
    onDeleteClick(): void {
        const item = this.item();

        if (item.kind === 'MANUAL') {
            this.deleteManual.emit(item.id);
        } else if (item.kind === 'RECIPE') {
            this.deleteRecipeGroup.emit(item.groupKey);
        }
    }

    onSourcePointerEnter(event: PointerEvent): void {
        if (event.pointerType === 'mouse') {
            this.openSources();
        }
    }

    onSourcePointerLeave(event: PointerEvent): void {
        if (event.pointerType === 'mouse' && !this.sourcesPinned()) {
            this.sourcesOpen.set(false);
        }
    }

    onSourceClick(event: MouseEvent): void {
        event.stopPropagation();
        if (this.isMutating()) {
            return;
        }

        this.sourcesPinned.update(value => !value);
        this.sourcesOpen.set(this.sourcesPinned());
    }

    onSourceFocus(): void {
        this.openSources();
    }

    onSourceKeydown(event: KeyboardEvent): void {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            this.onSourceClick(event as unknown as MouseEvent);
            return;
        }

        if (event.key !== 'Escape') {
            return;
        }

        event.stopPropagation();
        this.sourcesPinned.set(false);
        this.sourcesOpen.set(false);
    }

    sourcesPanelId(): string {
        return `shopping-sources-${this.item().groupKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    }

    recipeSources(): ShoppingListRecipeSourceVm[] {
        const item = this.item();
        return item.kind === 'RECIPE' ? item.recipeSources : [];
    }

    @HostListener('document:click', ['$event'])
    onDocumentClick(event: MouseEvent): void {
        if (!this.elementRef.nativeElement.contains(event.target as Node)) {
            this.sourcesPinned.set(false);
            this.sourcesOpen.set(false);
        }
    }

    private openSources(): void {
        if (this.isMutating()) {
            return;
        }

        this.sourcesOpen.set(true);
    }

    private isMutating(): boolean {
        return this.isToggling() || this.isDeleting();
    }
}
