import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface SubscriptionCancelDialogData {
    endDate: Date | null;
}

@Component({
    selector: 'pych-subscription-cancel-dialog',
    standalone: true,
    imports: [DatePipe, MatButtonModule, MatDialogModule],
    template: `
        <h2 mat-dialog-title>Anulować odnowienie?</h2>
        <mat-dialog-content>
            <p>
                Premium pozostanie aktywne do
                <strong>{{ data.endDate | date: 'd MMMM y' : undefined : 'pl' }}</strong
                >. Późniejsze odnowienia zostaną wyłączone.
            </p>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-button type="button" (click)="dialogRef.close(false)">Wróć</button>
            <button mat-flat-button color="primary" type="button" (click)="dialogRef.close(true)">
                Anuluj subskrypcję
            </button>
        </mat-dialog-actions>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionCancelDialogComponent {
    readonly dialogRef = inject(MatDialogRef<SubscriptionCancelDialogComponent>);
    readonly data = inject<SubscriptionCancelDialogData>(MAT_DIALOG_DATA);
}
