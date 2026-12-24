import { getUsdToInrRate } from "./get-conversion-rates"

// import { ExchangeRateService } from "./get-conversion-rates";
export const InrEQValue = {
    usd: 1 / Number((async function() {return await getUsdToInrRate()})())
}

export const etNewsLetterURL = 'https://api.example.com/etnewsletter.php?utm_source=Mailer&action=profile_completion&utm_source=Mailer&utm_medium=newsletter&utm_campaign=etbfsi_news_2025-06-09&dt=2025-06-09&em=ZWF0b2ZvdW5kZXJAMWZpbmFuY2UuY28uaW4='