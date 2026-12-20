const { onRequest } = require("firebase-functions/v2/https");
const { Client, Environment } = require("square");
const crypto = require("crypto");

exports.api = onRequest({ cors: true }, async (req, res) => {
  const path = req.path.replace(/^\/api/, "");

  if (path === "/pay" && req.method === "POST") {
    return handlePayment(req, res);
  }

  res.status(404).json({ error: "Not found" });
});

async function handlePayment(req, res) {
  const { sourceId, amount, currency, accessToken, environment, orderDetails } =
    req.body;

  if (!sourceId || !amount || !accessToken) {
    return res.status(400).json({
      success: false,
      error: "sourceId, amount et accessToken sont requis",
    });
  }

  if (amount <= 0) {
    return res.status(400).json({
      success: false,
      error: "Le montant doit être supérieur à 0",
    });
  }

  const client = new Client({
    accessToken,
    environment:
      environment === "production"
        ? Environment.Production
        : Environment.Sandbox,
  });

  const idempotencyKey = crypto.randomUUID();
  const amountInCents = Math.round(amount * 100);

  try {
    const { result } = await client.paymentsApi.createPayment({
      sourceId,
      idempotencyKey,
      amountMoney: {
        amount: BigInt(amountInCents),
        currency: currency || "USD",
      },
      autocomplete: true,
      note: orderDetails
        ? `Bread Bros - ${orderDetails.items || ""} - ${orderDetails.customerName || ""}`
        : "Bread Bros Order",
    });

    const payment = result.payment;
    const status = payment.status;

    if (status === "COMPLETED") {
      return res.json({
        success: true,
        paid: true,
        paymentId: payment.id,
        status: status,
        receiptUrl: payment.receiptUrl || null,
        amountCharged: Number(payment.totalMoney.amount) / 100,
        currency: payment.totalMoney.currency,
      });
    }

    if (status === "APPROVED") {
      return res.json({
        success: true,
        paid: true,
        paymentId: payment.id,
        status: status,
        receiptUrl: payment.receiptUrl || null,
        amountCharged: Number(payment.totalMoney.amount) / 100,
        currency: payment.totalMoney.currency,
      });
    }

    return res.status(402).json({
      success: false,
      paid: false,
      error: `Paiement non complété. Statut: ${status}`,
      status: status,
      paymentId: payment.id,
    });
  } catch (error) {
    const errors = error.errors || [{ detail: error.message }];
    const errorMsg = errors.map((e) => e.detail).join(", ");

    let userMsg = errorMsg;
    if (errorMsg.includes("could not be authorized") || errorMsg.includes("UNAUTHORIZED")) {
      userMsg = "Clé d'accès Square invalide. Vérifiez l'Access Token dans les paramètres du dashboard.";
    } else if (errorMsg.includes("NOT_FOUND")) {
      userMsg = "Location ID Square invalide. Vérifiez dans les paramètres du dashboard.";
    }

    return res.status(400).json({
      success: false,
      paid: false,
      error: userMsg,
    });
  }
}
