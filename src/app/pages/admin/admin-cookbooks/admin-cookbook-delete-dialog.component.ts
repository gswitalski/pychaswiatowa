import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface AdminCookbookDeleteDialogData {
    title: string;
}

@Component({
    selector: 'pych-admin-cookbook-delete-dialog',
    standalone: true,
    imports: [MatButtonModule, MatDialogModule],
    template: `
        <h2 mat-dialog-title>Usuń książkę</h2>
        <mat-dialog-content>
            Czy na pewno chcesz usunąć książkę „{{ data.title }}”? Zniknie ona i jej spis.
            Przepisy zostaną w aplikacji i w innych książkach.
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button type="button" [mat-dialog-close]="false">Anuluj</button>
            <button mat-flat-button color="warn" type="button" [mat-dialog-close]="true">Usuń</button>
        </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminCookbookDeleteDialogComponent {
    readonly data = inject<AdminCookbookDeleteDialogData>(MAT_DIALOG_DATA);
}
