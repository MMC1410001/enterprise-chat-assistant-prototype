import { log } from "../utils/logging";

const FALLBACK_USD_TO_INR = 85;

export const getUsdToInrRate =
  async (): Promise<number> => {
    if (process.env.NODE_ENV === "development") return FALLBACK_USD_TO_INR;
    const API_URL = process.env.EXCHANGE_RATE_API_URL;
    const API_KEY = process.env.EXCHANGE_RATE_API_KEY;

    if (!API_URL || !API_KEY) {
      log("Exchange rate API URL or key not found", undefined, "EXCHANGE_RATE");
      return FALLBACK_USD_TO_INR;
    }

    const response = await fetch(`${API_URL}?app_id=${API_KEY}&symbols=INR`, { cache: 'force-cache', next: { revalidate: 86400 } });

    if (!response.ok) {
      log("Exchange Rate API was hit but failed to fetch the rate", response, "EXCHANGE_RATE");
      return FALLBACK_USD_TO_INR;
    }

    const data = await response.json();
    const usdToInr = data?.rates?.INR;

    if (!usdToInr) {
      log("Exchange Rate API was hit but failed to obtain the rate from response body", undefined, "EXCHANGE_RATE");
      return FALLBACK_USD_TO_INR;
    }
    log("Exchange Rate API was hit and successfully fetched the rate", usdToInr, "EXCHANGE_RATE");
    return usdToInr;
  };
