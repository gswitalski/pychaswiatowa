export function renderSubscriptionWinbackEmail(params: { username: string; pricingUrl: string }): {
    subject: string;
    html: string;
    text: string;
} {
    return {
        subject: 'Wróć do PychaŚwiatowa Premium',
        html: `<p>Cześć ${params.username},</p><p>Twoja subskrypcja Premium wygasła po nieudanej płatności.</p><p><a href="${params.pricingUrl}">Wybierz subskrypcję ponownie</a>.</p>`,
        text: `Cześć ${params.username}, subskrypcja Premium wygasła. Wybierz subskrypcję ponownie: ${params.pricingUrl}`,
    };
}
