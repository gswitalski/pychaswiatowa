export function renderPaymentFailedEmail(params: { username: string; settingsUrl: string }): {
    subject: string;
    html: string;
    text: string;
} {
    return {
        subject: 'Nie udało się odnowić subskrypcji PychaŚwiatowa',
        html: `<p>Cześć ${params.username},</p><p>Nie udało się pobrać opłaty za subskrypcję Premium.</p><p><a href="${params.settingsUrl}">Zaktualizuj metodę płatności</a>, aby zachować dostęp Premium.</p>`,
        text: `Cześć ${params.username}, nie udało się odnowić subskrypcji Premium. Zaktualizuj metodę płatności: ${params.settingsUrl}`,
    };
}
