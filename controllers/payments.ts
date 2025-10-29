import { RequestHandler } from "express";
import {
  Environment,
  IntegrationApiKeys,
  IntegrationCommerceCodes,
  Options,
  WebpayPlus,
} from "transbank-sdk";
import { isProduction } from "../utils/helpers";

export const create: RequestHandler = async (request, response) => {
  console.log(request);
  try {
    let buyOrder = "O-" + Math.floor(Math.random() * 10000) + 1;
    let sessionId = "S-" + Math.floor(Math.random() * 10000) + 1;
    let amount = 50;
    // 597047250420
    let returnUrl = isProduction()
      ? "https://pagos.jahuel.cl/pago/estado"
      : "http://localhost:3000/pago/estado";

    const options = new Options(
      isProduction()
        ? (process.env.WEBPAY_API_KEY_ID as string)
        : IntegrationCommerceCodes.WEBPAY_PLUS,
      isProduction()
        ? (process.env.WEBPAY_API_KEY_SECRET as string)
        : IntegrationApiKeys.WEBPAY,
      isProduction() ? Environment.Production : Environment.Integration
    );

    const createResponse = await new WebpayPlus.Transaction(options).create(
      buyOrder,
      sessionId,
      amount,
      returnUrl
    );

    let token = createResponse.token;
    let url = createResponse.url;

    response.status(200).json({
      token,
      url,
    });
  } catch (e) {
    response.status(500).json({
      message: "Ocurrió un error en la creación del pago, intente nuevamente.",
    });
  }
};

export const commit: RequestHandler = async (req, res) => {
  try {
    const { token } = req.query;
    const response = await new WebpayPlus.Transaction(
      new Options(
        IntegrationCommerceCodes.WEBPAY_PLUS,
        IntegrationApiKeys.WEBPAY,
        Environment.Integration
      )
    ).commit(token as string);

    res.status(200).json(response);
  } catch (e) {
    res.status(500).json({
      message: "Ocurrió un error en la creación del pago, intente nuevamente.",
    });
  }
};
