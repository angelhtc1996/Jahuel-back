import dayjs from "dayjs";
import { Request, Response, response } from "express";
import { Parser } from "json2csv";
import nodemailer from "nodemailer";
import reservation from "../models/reservation";
import Room from "../models/room";
import puppeteer, { PaperFormat } from "puppeteer";
import Program from "../models/program";
import path from "path";
import fs from "fs";
import { isProduction } from "../utils/helpers";

type ReservationMailParams = {
  guests: string;
  selectedRoom: string;
  check_in: string;
  check_out: string;
  program: string;
  room_configuration: string;
  comment: string;
  name: string;
  email: string;
  phone: string;
  payment_order: string;
  payment_method: string;
  total_price: string;
  total_amount: string;
  currency: string;
  transaction_date: string;
  auth_code: string;
  payment_type: string;
  credit: string;
  credit_type: string;
  last_digits: string;
  commerce_name: string;
  commerce_url: string;
  buyer_name: string;
  transaction_type: string;
  session_id: string;
  program_description: string;
  general_terms: string;
  cancellation_policies: string;
};

interface LastEmailSent {
  reservationId: number;
  timestamp: Date;
  email: string;
}

const replaceMailValues = (params: ReservationMailParams) => {
  let html = fs.readFileSync(
    path.resolve(__dirname, "../templates/reservation.html"),
    "utf-8"
  );
  Object.keys(params).forEach((param) => {
    html = html.replace(
      `{{${param}}}`,
      params[param as keyof ReservationMailParams]
    );
  });
  return html;
};

export const getReport = async (req: Request, res: Response) => {
  try {
    // Retrieve the data from the database
    const data = await reservation.findAll({
      order: [["createdAt", "DESC"]], // Ordena por fecha de creación descendente
    });

    // Convert the data to CSV format
    const json2csvParser = new Parser();
    const filteredData = data.map((item) => ({
      ID: item.id,
      NOMBRE: item.name,
      TELEFONO: item.phone,
      CORREO: item.email,
      ORDEN_ID: item.order_id,
      SESSION_ID: item.session_id,
      TRANSACCION: item.transaction_id,
      ESTATUS: item.status,
      ADULTOS: item.adults,
      NINO: item.children,
      INFANTES: item.infants,
      ID_HABITACION: item.room_id,
      N_DE_CUARTOS: item.number_of_rooms,
      CAMAS_EXTRA: item.number_of_extra_beds,
      N_DEL_PROGRAMA: item.program_id,
      PRECIO_TOTAL: item.total_price,
      FECHA_RESERVADA: item.start_date,
      FECHA_FINAL_RESERVADA: item.end_date,
      CONFIGURACION_DE_HABITACION: item.room_configuration,
      COMENTARIOS: item.comment,
      FECHA_DE_COMPRA: item.purchase_date,
    }));
    const csv = json2csvParser.parse(filteredData);

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="report.csv"');

    // Send the CSV file
    res.send(csv);
  } catch (e) {
    res
      .status(500)
      .send(
        "Ah! currido un error al generar el reporte, por favor comuniquese con el area de soporte"
      );
  }
};

export const notificationEmailLastReservas = async (
  req: Request,
  res: Response
) => {
  try {
    const data = await reservation.findAll({
      limit: 1,
      order: [["createdAt", "DESC"]],
    });

    const anySuccess = data.some(
      (reservation) => reservation.status === "SUCCESS"
    );

    let transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    const json2csvParser = new Parser();

    const filteredData = data.map((item) => ({
      ID: item.id,
      NOMBRE: item.name,
      TELEFONO: item.phone,
      CORREO: item.email,
      ORDEN_ID: item.order_id,
      SESSION_ID: item.session_id,
      TRANSACCION: item.transaction_id,
      ESTATUS: item.status,
      ADULTOS: item.adults,
      NINO: item.children,
      INFANTES: item.infants,
      ID_HABITACION: item.room_id,
      N_DE_CUARTOS: item.number_of_rooms,
      CAMAS_EXTRA: item.number_of_extra_beds,
      N_DEL_PROGRAMA: item.program_id,
      PRECIO_TOTAL: item.total_price,
      FECHA_RESERVADA: item.start_date,
      FECHA_FINAL_RESERVADA: item.end_date,
      CONFIGURACION_DE_HABITACION: item.room_configuration,
      COMENTARIOS: item.comment,
      FECHA_DE_COMPRA: item.purchase_date,
    }));

    const csvData = json2csvParser.parse(filteredData);

    const attachment = {
      filename: "report.csv",
      content: Buffer.from(csvData).toString("base64"),
      encoding: "base64",
      contentType: "text/csv",
    };

    if (!anySuccess) {
      const mailOptions = {
        from: process.env.MAIL_USERNAME,
        to: "alertas@jahuel.cl",
        subject: "Reportes pasadas las 24hrs",
        text: "En las ultimas 24hrs no se han recibido reservas.",
        attachments: [attachment],
      };

      transporter.sendMail(mailOptions, (error, info) => {
        if (error) {
          res.status(500).send(error);
        }
        if (info) {
          res.status(200).send("Envio de correo exitoso" + info);
        }
      });
    } else {
      res.send("No se ha enviado correo, por que todo funciona correctamente");
    }
  } catch (e) {
    console.log(e);
  }
};

export const lastRoomsNotification = async (ra: any) => {
  const room = await Room.findOne({
    where: {
      id: ra?.dataValues?.room_id,
    },
  });

  const availabilityDate = dayjs(ra.dataValues.availability_id);
  const currentDate = dayjs();

  if (availabilityDate.isBefore(currentDate)) {
    console.log(
      "La fecha de disponibilidad es anterior a la fecha actual, no se enviará el correo."
    );
    return;
  }
  let transporter = nodemailer.createTransport({
    host: "secure.emailsrvr.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.MAIL_USERNAME,
      pass: process.env.MAIL_PASSWORD,
    },
  });

  const mailOptions = {
    from: process.env.MAIL_USERNAME,
    to: "alertas@jahuel.cl",
    subject: "Nos quedamos sin habitación",
    text: `Nos hemos quedado sin disponibilidad de habitaciones, con el nombre la habitación: ${room?.dataValues.name}, para la fecha: ${ra.dataValues.availability_id}`,
  };

  transporter.sendMail(mailOptions, (error, info) => {
    if (error) {
      console.error(error);
      response.status(500).send(error);
    }
    if (info) {
      response.status(200).send(info);
    }
  });
};

export const sendFailedAndPendingPurchaseDetails = async (
  req: Request,
  res: Response
) => {
  try {
    // Retrieve failed and pending purchases from the database
    const failedAndPendingPurchases = await reservation.findAll({
      where: {
        status: ["FAILED", "PENDING"],
      },
      limit: 1,
      order: [["createdAt", "DESC"]],
    });

    if (failedAndPendingPurchases.length === 0) {
      return res
        .status(200)
        .send("No se encontraron compras en estado FALLIDA o PENDIENTE.");
    }

    // Configure the email transporter
    let transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    // Iterate over each failed or pending purchase and send an email
    for (const purchase of failedAndPendingPurchases) {
      const program = await Program.findByPk(purchase.program_id);
      const room = await Room.findByPk(purchase.room_id);

      const adults =
        purchase.adults > 0
          ? `${purchase.adults} ${purchase.adults > 1 ? "adultos" : "adulto"}`
          : "";
      const children =
        purchase.children > 0
          ? `+ ${purchase.children} ${purchase.children > 1 ? "niños" : "niño"}`
          : "";
      const infants =
        purchase.infants > 0
          ? `+ ${purchase.infants} ${
              purchase.infants > 1 ? "infantes" : "infante"
            }`
          : "";

      const dayjsStartDate = dayjs(purchase.start_date);
      const dayjsEndDate = dayjs(purchase.end_date);
      const length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));
      const days = [];
      days.push(purchase.start_date);
      for (let i = 1; i < length; i++) {
        days.push(dayjs(purchase.start_date).add(i, "d").format("YYYY-MM-DD"));
      }

      const roomConfigurationHtml = purchase.room_configuration
        .split(",")
        .map((config, index) => {
          let row = `<tr><td>${room && room.name} ${index + 1}</td>`;
          row += `<td>${config}</td></tr>`;
          return row;
        })
        .join("");

      const general_terms = program?.general_terms?.trim()
        ? program.general_terms
        : `<li>Garantía de ingreso: al momento de su llegada deberá dejar obligatoriamente una garantía en recepción con tarjeta de crédito.</li>
           <li>NO SE RECIBEN PAGOS EN EFECTIVO, EN NINGÚN PUNTO DE VENTA DEL HOTEL.</li>
           <li>Se necesitarán los nombres completos, números de pasaportes o cédula de identidad y mail de contacto de todos los pasajeros.</li>
           <li>No se permite el ingreso de ningún tipo de comestibles ni bebestibles.</li>
           <li>No se permite ingreso de mascotas al recinto.</li>
           <li>En caso de no cumplir con la hora de salida establecida, el Hotel está facultado para realizar un cargo de una noche adicional a su tarjeta de crédito.</li>
           <li>Está prohibido fumar en habitaciones y sus balcones. En caso de ser reportado este hecho por nuestro Departamento de Housekeeping, se aplicará una multa equivalente a 100 USD, por concepto de sanitización y desodorización.</li>
           <li>Todo objeto olvidado será guardado durante 90 días. De no ser retirado durante este plazo, será entregado a una institución de beneficencia.</li>`;

      const cancellation_policies = program?.cancellation_policies?.trim()
        ? program.cancellation_policies
        : `<li>En caso de no concurrir en la fecha establecida, su reserva estará sujeta a cobro por parte del Hotel en el equivalente a una noche como NO SHOW por habitación.</li>
           <li>En caso de que el huésped a su llegada decida retirarse, el hotel está facultado a realizar el cargo a su tarjeta de crédito, correspondiente a una noche como NO SHOW por habitación.</li>
           <li>Toda anulación deberá ser solicitada vía e-mail a reservas@jahuel.cl , indicando nombre del pasajero.</li>`;

      const pdfHtml = replaceMailValues({
        auth_code: purchase.transaction_id || "N/A", // No authorization code for failed/pending
        buyer_name: purchase.name,
        check_in: purchase.start_date,
        check_out: purchase.end_date,
        comment: purchase.comment,
        commerce_name: "Termas Jahuel Hotel & Spa",
        commerce_url: "http://www.jahuel.cl",
        room_configuration: `${roomConfigurationHtml}`,
        credit: "N/A", // No credit info for failed/pending
        credit_type: "N/A",
        currency: "CLP",
        email: purchase.email,
        guests: `${adults + children + infants}`,
        last_digits: "N/A", // No card info for failed/pending
        name: purchase.name,
        payment_method: "Webpay", // Assuming Webpay was the intended method
        payment_order: purchase.order_id || "N/A",
        payment_type: purchase.transaction_id ? "Venta" : "N/A", // Adjust as needed
        phone: purchase.phone,
        program: program?.name || "",
        selectedRoom: room?.name || "",
        total_price: new Intl.NumberFormat("es-CL").format(
          purchase.total_price
        ),
        transaction_date: purchase.purchase_date, // Use purchase date if available, else creation date
        transaction_type: purchase.transaction_id ? "Venta" : "Intento", // Adjust as needed
        total_amount: new Intl.NumberFormat("es-CL").format(
          purchase.total_price
        ),
        session_id: purchase.session_id || "N/A",
        program_description: program?.description || "",
        general_terms,
        cancellation_policies,
      });

      const pdfOptions = {
        format: "A4" as PaperFormat,
        printBackground: true,
        margin: {
          top: "10mm",
          right: "10mm",
          bottom: "20mm",
          left: "10mm",
        },
      };

      const browser = await puppeteer.launch({
        headless: true,
        executablePath: process.env.CHROME_EXECUTABLE_PATH, // Asegúrate de tener la ruta configurada
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--no-zygote",
          "--single-process",
        ],
      });
      const page = await browser.newPage();
      await page.setContent(pdfHtml, { waitUntil: "networkidle0" });
      const pdfBuffer = Buffer.from(await page.pdf(pdfOptions));
      await browser.close();

      const bodyHtml = fs.readFileSync(
        path.resolve(__dirname, "../templates/mail.html"),
        "utf-8"
      );

      const mailOptions = {
        from: process.env.MAIL_USERNAME,
        to: ["alertaibe@jahuel.cl"],
        subject: `Intento de Reserva - Estado: ${purchase.status}`,
        html: bodyHtml,
        attachments: [
          {
            filename: `detalles-de-reserva-en-estado-${purchase.status}.pdf`,
            content: pdfBuffer,
          },
          {
            filename: "image.png",
            path: path.resolve(__dirname, "../templates/logo-color.jpg"),
            cid: "logo@jahuel.cl",
          },
        ],
      };

      transporter.sendMail(mailOptions, function (error, info) {
        if (error) {
          console.error(`Error al enviar correo a ${purchase.email}:`, error);
        } else {
          console.log(`Correo enviado a ${purchase.email}:`, info.response);
        }
      });
    }

    res
      .status(200)
      .send(
        "Se enviaron correos con los detalles de las compras FALLIDAS y PENDIENTES."
      );
  } catch (e) {
    console.error("Error al procesar la solicitud:", e);
    res.status(500).json({
      message: "Algo salió mal al procesar las compras fallidas/pendientes.",
    });
  }
};

// Keep track of the last emails sent
/*export const checkPendingReservationsAfter30Min = async (
  req: Request,
  res: Response
) => {
  try {
    // Get current time and start of day
    const currentTime = dayjs();
    const startOfToday = currentTime.startOf("day");

    // Find reservations that are in PENDING or FAILED status
    const pendingReservations = await reservation.findAll({
      where: {
        status: ["PENDING", "FAILED"],
        purchase_date: {
          [Op.gte]: startOfToday.toDate(), // Only get reservations from today
        },
      },
      order: [["createdAt", "DESC"]],
    });

    if (pendingReservations.length === 0) {
      return res
        .status(200)
        .send(
          "No se encontraron reservas pendientes o fallidas para notificar hoy."
        );
    }

    // Configure email transporter
    let transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    let emailsSent = 0;
    let emailsSkipped = 0;

    // Process each reservation
    for (const purchase of pendingReservations) {
      // Check if the reservation was created at least 30 minutes ago
      const createdAt = dayjs(purchase.purchase_date);
      const minutesSinceCreation = currentTime.diff(createdAt, "minute");

      if (minutesSinceCreation < 30) {
        // Skip reservations that are less than 30 minutes old
        continue;
      }

      // Create a unique key for this reservation and status
      const emailKey = `email:reservation:${purchase.id}:${purchase.status}`;

      if (purchase.send_email_key && purchase.send_email_key > "0") {
        console.log(
          `Correo enviado anteriormente para reserva ID: ${purchase.id}, estado: ${purchase.status}`
        );
        emailsSkipped++;
        continue;
      }

      // Fetch related data
      const program = await Program.findByPk(purchase.program_id);
      const room = await Room.findByPk(purchase.room_id);

      // Format guest information
      const adults =
        purchase.adults > 0
          ? `${purchase.adults} ${purchase.adults > 1 ? "adultos" : "adulto"}`
          : "";
      const children =
        purchase.children > 0
          ? `${purchase.children} ${purchase.children > 1 ? "niños" : "niño"}`
          : "";
      const infants =
        purchase.infants > 0
          ? `${purchase.infants} ${
              purchase.infants > 1 ? "infantes" : "infante"
            }`
          : "";

      // Format room configuration
      const roomConfigurationHtml = purchase.room_configuration
        .split(",")
        .map((config, index) => {
          return `<tr>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              room && room.name
            } ${index + 1}</td>
            <td style="border: 1px solid #ddd; padding: 8px;">${config}</td>
          </tr>`;
        })
        .join("");

      // Create HTML email with table instead of PDF
      const emailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Alerta: Reserva en estado ${purchase.status}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 800px; margin: 0 auto; padding: 20px; }
          .header { text-align: center; margin-bottom: 30px; }
          .logo { max-width: 200px; }
          h1 { color: #0F4C81; }
          h2 { color: #0F4C81; margin-top: 30px; }
          table { border-collapse: collapse; width: 100%; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background-color: #f2f2f2; }
          .highlight { background-color: #FFF9C4; }
          .footer { margin-top: 40px; font-size: 12px; color: #666; border-top: 1px solid #eee; padding-top: 20px; }
          .alert { background-color: #FFEBEE; border-left: 4px solid #F44336; padding: 15px; margin: 20px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <img src="cid:logo@jahuel.cl" alt="Termas Jahuel Hotel & Spa" class="logo">
            <h1>Alerta: Reserva en estado ${
              purchase.status
            } después de 30 minutos</h1>
          </div>
          
          <div class="alert">
            <strong>Atención:</strong> Esta reserva ha permanecido en estado ${
              purchase.status
            } por más de 30 minutos.
          </div>
          
          <h2>Detalles de la Reserva</h2>
          <table>
            <tr>
              <th colspan="2">Información General</th>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>ID de Reserva</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.id
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Estado</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px; ${
                purchase.status === "FAILED"
                  ? "color: red; font-weight: bold;"
                  : ""
              }">${purchase.status}</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Fecha de Creación</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${dayjs(
                purchase.purchase_date
              ).format("DD/MM/YYYY HH:mm:ss")}</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Orden ID</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.order_id || "N/A"
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Session ID</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.session_id || "N/A"
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Transacción ID</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.transaction_id || "N/A"
              }</td>
            </tr>
          </table>
          
          <h2>Información del Cliente</h2>
          <table>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Nombre</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.name
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Email</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.email
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Teléfono</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.phone
              }</td>
            </tr>
          </table>
          
          <h2>Detalles de la Estadía</h2>
          <table>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Check-in</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.start_date
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Check-out</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                purchase.end_date
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Programa</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                program?.name || "N/A"
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Habitación</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">${
                room?.name || "N/A"
              }</td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Huéspedes</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">
                ${adults ? adults : ""}
                ${children ? ` + ${children}` : ""}
                ${infants ? ` + ${infants}` : ""}
              </td>
            </tr>
            <tr>
              <td style="border: 1px solid #ddd; padding: 8px;"><strong>Precio Total</strong></td>
              <td style="border: 1px solid #ddd; padding: 8px;">CLP ${new Intl.NumberFormat(
                "es-CL"
              ).format(purchase.total_price)}</td>
            </tr>
          </table>
          
          <h2>Configuración de Habitación</h2>
          <table>
            <tr>
              <th style="border: 1px solid #ddd; padding: 8px;">Habitación</th>
              <th style="border: 1px solid #ddd; padding: 8px;">Configuración</th>
            </tr>
            ${roomConfigurationHtml}
          </table>
          
          ${
            purchase.comment
              ? `
          <h2>Comentarios</h2>
          <p>${purchase.comment}</p>
          `
              : ""
          }
          
          <div class="footer">
            <p>Este es un correo automático generado por el sistema. Por favor no responda a este mensaje.</p>
            <p>© ${new Date().getFullYear()} Termas Jahuel Hotel & Spa. Todos los derechos reservados.</p>
          </div>
        </div>
      </body>
      </html>
      `;

      try {
        // Generate a unique message ID for this email

        // Configure email options with the message ID
        const mailOptions = {
          from: process.env.MAIL_USERNAME,
          to: ["angelhtc1996@gmail.com"],
          bcc: isProduction()
            ? ["angelhtc1996@gmail.com"]
            : ["davidrosas1987@gmail.com"],
          subject: `Alerta: Reserva #${purchase.id} en estado ${purchase.status} después de 30 minutos`,
          html: emailHtml,
          attachments: [
            {
              filename: "logo.jpg",
              path: path.resolve(__dirname, "../templates/logo-color.jpg"),
              cid: "logo@jahuel.cl",
            },
          ],
        };

        // Send the email
        const info = await transporter.sendMail(mailOptions);
        console.log(
          `Correo enviado para reserva ID ${purchase.id}:`,
          info.response
        );

        const emailKey = Math.floor(Date.now() / 1000); // Unix timestamp
        Reservation.update(
          { send_email_key: JSON.stringify(emailKey) },
          { where: { email: purchase.email } }
        )
          .then((result) => {
            console.log(result);
          })
          .catch((error) => {
            console.error(error);
          });
        emailsSent++;
      } catch (error) {
        console.error(
          `Error al enviar correo para reserva ID ${purchase.id}:`,
          error
        );
      }
    }

    return res
      .status(200)
      .send(
        `Proceso completado. Se enviaron ${emailsSent} correos de notificación. Se omitieron ${emailsSkipped} correos duplicados.`
      );
  } catch (e) {
    console.error("Error al procesar las reservas pendientes/fallidas:", e);
    return res.status(500).json({
      message:
        "Error al procesar las reservas pendientes/fallidas después de 30 minutos.",
      error: e instanceof Error ? e.message : String(e),
    });
  }
};

// Run the check every 5 minutes
setInterval(async () => {
  try {
    await checkPendingReservationsAfter30Min({} as Request, {} as Response);
  } catch (error) {
    console.error("Error running scheduled check:", error);
  }
}, 5 * 60 * 1000);*/
