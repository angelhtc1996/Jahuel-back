import dayjs from "dayjs";
import "dotenv/config";
import { RequestHandler } from "express";
import fs from "fs";
import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import path from "path";
import puppeteer, { PaperFormat } from "puppeteer";
import { Op } from "sequelize";
import {
  Environment,
  IntegrationApiKeys,
  IntegrationCommerceCodes,
  Options,
  WebpayPlus,
} from "transbank-sdk";
import { PaymentTypeEnum } from "../enum";
import Coupon from "../models/coupon";
import Program from "../models/program";
import ProgramRooms from "../models/program-rooms";
import Reservation from "../models/reservation";
import Room from "../models/room";
import RoomAvailabilities from "../models/room-availabilities";
import { isProduction } from "../utils/helpers";
import os from "os";
import { transactionQueueWithCallback } from "../utils/transaction-queque";

const isMac = os.platform() === "darwin"; // Detecta si es macOS
const executablePath = isMac
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" // Ruta en Mac
  : "/usr/bin/google-chrome";
type CreateReservationParams = {
  name: string;
  phone: string;
  email: string;
  adults: number;
  children: number;
  infants: number;
  room_id: number;
  program_id: number;
  start_date: string;
  end_date: string;
  comment: string;
  room_configuration: string;
  coupon: string;
};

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

type getReservationsParams = {
  status: string;
};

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

const checkRoomAvailability = async (
  room_id: number,
  start_date: string,
  end_date: string,
  number_of_rooms: number
): Promise<{ available: boolean; details: any[] }> => {
  const dayjsStartDate = dayjs(start_date);
  const dayjsEndDate = dayjs(end_date);
  const length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));

  const days = [];
  days.push(start_date);
  for (let i = 1; i < length; i++) {
    days.push(dayjsStartDate.add(i, "d").format("YYYY-MM-DD"));
  }

  const roomAvailabilities = await RoomAvailabilities.findAll({
    where: {
      room_id: room_id,
      availability_id: { [Op.in]: days },
    },
  });

  // Verificar si hay suficientes habitaciones disponibles para todos los días
  const insufficientDays = roomAvailabilities.filter(
    (ra) => ra.available_rooms < number_of_rooms
  );

  return {
    available: insufficientDays.length === 0,
    details: roomAvailabilities,
  };
};

export const createReservation: RequestHandler = async (req, res) => {
  try {
    const reservation = req.body as CreateReservationParams;
    if (
      !reservation.adults ||
      !reservation.program_id ||
      !reservation.room_id ||
      !reservation.start_date ||
      !reservation.end_date
    ) {
      return res.status(400).send({
        message: "Parámetros inválidos",
      });
    }

    console.log(reservation, "==========================");
    const length = Math.ceil(
      dayjs(reservation.end_date).diff(reservation.start_date, "d", true)
    );
    const programRooms = await ProgramRooms.findOne({
      include: [
        {
          model: Room,
        },
      ],
      where: {
        program_id: reservation.program_id,
        room_id: reservation.room_id,
        start_date: {
          [Op.lte]: reservation.end_date,
        },
        end_date: {
          [Op.gte]: reservation.end_date,
        },
      },
    });

    const coupon = await Coupon.findOne({
      where: {
        code: {
          [Op.eq]: reservation.coupon,
        },
        program_id: reservation.program_id,
        start_date: {
          [Op.lte]: reservation.start_date,
        },
        end_date: {
          [Op.gte]: reservation.end_date,
        },
      },
    });

    const pax = reservation.adults + reservation.children;

    if (programRooms && programRooms.room) {
      const dbRoom = programRooms.room;
      const numberOfRooms = Math.ceil(pax / dbRoom.max_occupants);

      // ✅ VERIFICAR DISPONIBILIDAD ANTES DE CREAR LA RESERVA
      const availabilityCheck = await checkRoomAvailability(
        reservation.room_id,
        reservation.start_date,
        reservation.end_date,
        numberOfRooms
      );

      if (!availabilityCheck.available) {
        return res.status(400).json({
          message:
            "No hay suficientes habitaciones disponibles para las fechas seleccionadas",
          availableRooms: availabilityCheck.details.map((ra) => ({
            date: ra.availability_id,
            available: ra.available_rooms,
          })),
        });
      }

      const roomsDetail = [];
      let guests = pax;

      for (let i = 0; i < numberOfRooms; i++) {
        roomsDetail.push({
          price: 0,
          additionalBedPrice: 0,
          guests: 0,
          hasExtraBed: false,
        });
      }

      while (guests > 0) {
        roomsDetail[guests % numberOfRooms].guests += 1;
        guests -= 1;
      }

      for (let i = 0; i < numberOfRooms; i++) {
        roomsDetail.forEach(
          (room) =>
            (room.hasExtraBed =
              room.guests === dbRoom.max_occupants && dbRoom.can_add_rooms)
        );
      }

      for (let i = 0; i < numberOfRooms; i++) {
        roomsDetail.forEach((room) => {
          const prices = programRooms;
          if (prices) {
            room.price =
              room.guests > 1 ? prices.double_price : prices.single_price;
            room.additionalBedPrice =
              room.guests === dbRoom.max_occupants && room.hasExtraBed
                ? prices.additional_price
                : 0;
          }
        });
      }

      const price = roomsDetail.reduce((prev, curr) => (prev += curr.price), 0);
      const additionalPrice = roomsDetail.reduce(
        (prev, curr) => (prev += curr.additionalBedPrice),
        0
      );

      const total_price = (price + additionalPrice) * length;
      const discount = coupon ? (total_price * coupon.discount) / 100 : 0;

      const buyOrder = "O-" + randomUUID().toString().slice(0, 23);
      const sessionId = "S-" + randomUUID().toString().slice(0, 5);
      const amount = total_price - discount;
      const returnUrl = isProduction()
        ? "https://pagos.jahuel.cl/pago/estado"
        : "http://localhost:3000/pago/estado";

      const toptions = new Options(
        isProduction()
          ? (process.env.WEBPAY_API_KEY_ID as string)
          : IntegrationCommerceCodes.WEBPAY_PLUS,
        isProduction()
          ? (process.env.WEBPAY_API_KEY_SECRET as string)
          : IntegrationApiKeys.WEBPAY,
        isProduction() ? Environment.Production : Environment.Integration
      );

      const createResponse = await new WebpayPlus.Transaction(toptions).create(
        buyOrder,
        sessionId,
        amount,
        returnUrl
      );

      const token = createResponse.token;
      const url = createResponse.url;

      const currentTimestamp = dayjs().format("YYYY-MM-DD HH:mm:ss");

      await Reservation.create({
        ...reservation,
        number_of_rooms: numberOfRooms,
        number_of_extra_beds: roomsDetail.reduce(
          (prev, curr) => (prev += curr.hasExtraBed ? 1 : 0),
          0
        ),
        total_price: total_price - discount,
        order_id: buyOrder,
        transaction_id: token,
        session_id: sessionId,
        status: "PENDING",
        room_configuration: reservation.room_configuration,
        comment: reservation.comment,
        purchase_date: currentTimestamp,
        send_email: "0",
      });

      console.log(reservation, "=======================");

      return res.status(200).json({
        token,
        url,
      });
    }
  } catch (e) {
    res.status(500).json({
      message: "Algo ocurrió mal, intente más tarde",
    });
  }
};

export const validateReservation: RequestHandler = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ message: "missing parameters" });
    let transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });
    const toptions = new Options(
      process.env.WEBPAY_API_KEY_ID as string,
      process.env.WEBPAY_API_KEY_SECRET as string,
      isProduction() ? Environment.Production : Environment.Integration
    );
    const response = await new WebpayPlus.Transaction(toptions).commit(
      token as string
    );
    const isAuthorized =
      response.response_code === 0 && response.status === "AUTHORIZED";

    const reservation = await Reservation.findOne({
      where: {
        transaction_id: token as string,
      },
    });

    const prevStatus = reservation?.status;

    if (reservation) {
      reservation.status = isAuthorized ? "SUCCESS" : "FAILED";
      reservation.purchase_date = response.transaction_date;
      reservation.save();
    }

    if (reservation && Object.keys(reservation).length > 0) {
      console.log(isAuthorized);
      console.log(prevStatus);
      if (isAuthorized) {
        const adults =
          reservation.adults > 0
            ? `${reservation.adults} ${
                reservation.adults > 1 ? "adultos" : "adulto"
              }`
            : "";
        const children =
          reservation.children > 0
            ? `+ ${reservation.children} ${
                reservation.children > 1 ? "niños" : "niño"
              }`
            : "";
        const infants =
          reservation.infants > 0
            ? `+ ${reservation.infants} ${
                reservation.infants > 1 ? "infantes" : "infante"
              }`
            : "";
        const programPromise = Program.findOne({
          where: {
            id: reservation.program_id,
          },
        });
        const roomPromise = Room.findOne({
          where: {
            id: reservation.room_id,
          },
        });

        const dayjsStartDate = dayjs(reservation.start_date);
        const dayjsEndDate = dayjs(reservation.end_date);
        const length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));
        const days = [];
        days.push(reservation.start_date);
        for (let i = 1; i < length; i++) {
          days.push(
            dayjs(reservation.start_date).add(i, "d").format("YYYY-MM-DD")
          );
        }

        const roomAvailabilitiesPromise = RoomAvailabilities.findAll({
          where: {
            room_id: reservation.room_id,
            availability_id: { [Op.in]: days },
          },
        });

        const [room, program, roomAvailabilities] = await Promise.all([
          roomPromise,
          programPromise,
          roomAvailabilitiesPromise,
        ]);

        roomAvailabilities.forEach((ra) => {
          if (ra.available_rooms === 0 || ra.available_rooms < 0) {
            ra.available_rooms = 0;
            return ra.save();
          } else {
            ra.available_rooms =
              ra.available_rooms - reservation.number_of_rooms;
            ra.save();
          }
        });

        const roomConfigurationHtml = reservation.room_configuration
          .split(",")
          .map((config, index) => {
            let row = `<tr><td>${room && room.name} ${index + 1}</td>`;
            row += `<td>${config}</td></tr>`;
            return row;
          });

        const rowsConfiguration = roomConfigurationHtml.join("");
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
          auth_code: response.authorization_code,
          buyer_name: reservation.name,
          check_in: reservation.start_date,
          check_out: reservation.end_date,
          comment: reservation.comment,
          commerce_name: "Termas Jahuel Hotel & Spa",
          commerce_url: "http://www.jahuel.cl",
          room_configuration: `${rowsConfiguration}`,
          credit: response.installments_number,
          credit_type:
            response.installments_number > 0 ? "Con Cuotas" : "Sin Cuotas",
          currency: "CLP",
          email: reservation.email,
          guests: `${adults + children + infants}`,
          last_digits: response.card_detail.card_number,
          name: reservation.name,
          payment_method: "Webpay",
          payment_order: response.buy_order,
          payment_type:
            PaymentTypeEnum[
              response.payment_type_code as keyof typeof PaymentTypeEnum
            ],
          phone: reservation.phone,
          program: program?.name || "",
          selectedRoom: room?.name || "",
          total_price: new Intl.NumberFormat("es-CL").format(
            reservation.total_price
          ),
          transaction_date: response.transaction_date,
          transaction_type: "Venta",
          total_amount: new Intl.NumberFormat("es-CL").format(
            reservation.total_price
          ),
          session_id: reservation.session_id,
          program_description: program?.description || "",
          general_terms,
          cancellation_policies,
        });

        //preview pdf
        // const filePath = path.resolve(__dirname, "../temp/preview.pdf");
        // const fileHtml = path.resolve(__dirname, "../temp/debug.html");
        // const pathDebug = path.resolve(__dirname, "../temp/header-screenshot.png");
        // if (!fs.existsSync(path.dirname(filePath))) {
        //   fs.mkdirSync(path.dirname(filePath), { recursive: true });
        // }

        //end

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
          executablePath,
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
        //preview pdf
        // await page.screenshot({ path: pathDebug, fullPage: true });
        // fs.writeFileSync(fileHtml, pdfHtml);
        // await page.pdf({ path: filePath, ...pdfOptions });
        //end
        await browser.close();

        const bodyHtml = fs.readFileSync(
          path.resolve(__dirname, "../templates/mail.html"),
          "utf-8"
        );

        const mailOptions = {
          from: process.env.MAIL_USERNAME,
          to: reservation?.email,
          bcc: isProduction()
            ? ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"]
            : ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"],
          subject: "RESERVA TERMAS DE JAHUEL",
          html: bodyHtml,
          attachments: [
            {
              filename: "detalles-de-tu-reserva.pdf",
              content: pdfBuffer,
            },
            {
              filename: "image.png",
              path: path.resolve(__dirname, "../templates/logo-color.jpg"),
              cid: "logo@jahuel.cl",
            },
          ],
        };
        if (reservation.send_email != "1") {
          Reservation.update(
            { send_email: JSON.stringify(1) },
            { where: { email: reservation.email } }
          )
            .then((result) => {
              console.log(result);
            })
            .catch((error) => {
              console.error(error);
            });
          transporter.sendMail(mailOptions, function (error, info) {
            if (error) {
              console.log(error);
            } else {
              console.log("Email sent: " + info.response);
            }
          });
        }
      }
    }
    res.status(200).json({
      isAuthorized,
    });
  } catch (e) {
    console.log({ e, body: req.body });
    res.status(500).json({
      message: "Algo salió mal, intente nuevamente más tarde",
    });
  }
};

export const getReservations: RequestHandler = async (req, res) => {
  try {
    const { status } = req.query as getReservationsParams;
    const reservations = await Reservation.findAll({
      include: [
        {
          model: Program,
        },
        {
          model: Room,
        },
      ],
      where: {
        status,
      },
      order: [["id", "DESC"]],
    });
    res.status(200).json(reservations);
  } catch (e) {
    console.log(e);
    res.status(500).json({
      message: "Algo salió mal, intente nuevamente más tarde",
    });
  }
};

export const reSendPdf: RequestHandler = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ message: "missing parameters" });
    let transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    const toptions = new Options(
      isProduction()
        ? (process.env.WEBPAY_API_KEY_ID as string)
        : IntegrationCommerceCodes.WEBPAY_PLUS,
      isProduction()
        ? (process.env.WEBPAY_API_KEY_SECRET as string)
        : IntegrationApiKeys.WEBPAY,
      isProduction() ? Environment.Production : Environment.Integration
    );
    const response = await new WebpayPlus.Transaction(toptions).commit(
      token as string
    );

    const isAuthorized =
      response.response_code === 0 && response.status === "AUTHORIZED";

    const reservation = await Reservation.findOne({
      where: {
        transaction_id: token as string,
      },
    });
    const prevStatus = reservation?.status;
    if (reservation) {
      reservation.status = isAuthorized ? "SUCCESS" : "FAILED";
      reservation.save();
    }

    if (isAuthorized && reservation && prevStatus == "SUCCESS") {
      const adults =
        reservation.adults > 0
          ? `${reservation.adults} ${
              reservation.adults > 1 ? "adultos" : "adulto"
            }`
          : "";
      const children =
        reservation.children > 0
          ? `+ ${reservation.children} ${
              reservation.children > 1 ? "niños" : "niño"
            }`
          : "";
      const infants =
        reservation.infants > 0
          ? `+ ${reservation.infants} ${
              reservation.infants > 1 ? "infantes" : "infante"
            }`
          : "";
      const programPromise = Program.findOne({
        where: {
          id: reservation.program_id,
        },
      });
      const roomPromise = Room.findOne({
        where: {
          id: reservation.room_id,
        },
      });

      const dayjsStartDate = dayjs(reservation.start_date);
      const dayjsEndDate = dayjs(reservation.end_date);
      const length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));
      const days = [];
      days.push(reservation.start_date);
      for (let i = 1; i < length; i++) {
        days.push(
          dayjs(reservation.start_date).add(i, "d").format("YYYY-MM-DD")
        );
      }

      const roomAvailabilitiesPromise = RoomAvailabilities.findAll({
        where: {
          room_id: reservation.room_id,
          availability_id: { [Op.in]: days },
        },
      });

      const [room, program, roomAvailabilities] = await Promise.all([
        roomPromise,
        programPromise,
        roomAvailabilitiesPromise,
      ]);

      roomAvailabilities.forEach((ra) => {
        ra.available_rooms = ra.available_rooms - reservation.number_of_rooms;
        ra.save();
      });

      const roomConfigurationHtml = reservation.room_configuration
        .split(",")
        .map((config, index) => {
          let row = `<tr><td>${room && room.name} ${index + 1}</td>`;
          row += `<td>${config}</td></tr>`;
          return row;
        });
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
      const rowsConfiguration = roomConfigurationHtml.join("");

      const pdfHtml = replaceMailValues({
        auth_code: response.authorization_code,
        buyer_name: reservation.name,
        check_in: reservation.start_date,
        check_out: reservation.end_date,
        comment: reservation.comment,
        commerce_name: "Termas Jahuel Hotel & Spa",
        commerce_url: "http://www.jahuel.cl",
        room_configuration: `${rowsConfiguration}`,
        credit: response.installments_number,
        credit_type:
          response.installments_number > 0 ? "Con Cuotas" : "Sin Cuotas",
        currency: "CLP",
        email: reservation.email,
        guests: `${adults + children + infants}`,
        last_digits: response.card_detail.card_number,
        name: reservation.name,
        payment_method: "Webpay",
        payment_order: response.buy_order,
        payment_type:
          PaymentTypeEnum[
            response.payment_type_code as keyof typeof PaymentTypeEnum
          ],
        phone: reservation.phone,
        program: program?.name || "",
        selectedRoom: room?.name || "",
        total_price: new Intl.NumberFormat("es-CL").format(
          reservation.total_price
        ),
        transaction_date: response.transaction_date,
        transaction_type: "Venta",
        total_amount: new Intl.NumberFormat("es-CL").format(
          reservation.total_price
        ),
        session_id: reservation.session_id,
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
      //preview pdf
      // const filePath = path.resolve(__dirname, "../temp/preview.pdf");
      // const fileHtml = path.resolve(__dirname, "../temp/debug.html");
      // const pathDebug = path.resolve(__dirname, "../temp/header-screenshot.png");
      // if (!fs.existsSync(path.dirname(filePath))) {
      //   fs.mkdirSync(path.dirname(filePath), { recursive: true });
      // }

      //end

      const browser = await puppeteer.launch({
        headless: true,
        executablePath,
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
      //preview pdf
      // await page.screenshot({ path: pathDebug, fullPage: true });
      // fs.writeFileSync(fileHtml, pdfHtml);
      // await page.pdf({ path: filePath, ...pdfOptions });
      //end  ? ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"]
      //  : ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"],
      await browser.close();

      const bodyHtml = fs.readFileSync(
        path.resolve(__dirname, "../templates/mail.html"),
        "utf-8"
      );

      const mailOptions = {
        from: process.env.MAIL_USERNAME,
        to: reservation?.email,
        bcc: isProduction()
          ? ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"]
          : ["reservas@jahuel.cl", "madauy@jahuel.cl", "jgonzalez@jahuel.cl"],
        subject: "RESERVA TERMAS DE JAHUEL",
        html: bodyHtml,
        attachments: [
          {
            filename: "detalles.pdf",
            content: pdfBuffer,
          },
          {
            filename: "logo-color.jpg",
            path: path.resolve(__dirname, "../templates/logo-color.jpg"),
            cid: "logo@jahuel.cl",
          },
        ],
      };

      transporter.sendMail(mailOptions, function (error, info) {
        if (error) {
          console.log(error);
        } else {
          console.log("Email sent: " + info.response);
        }
      });
    }
    res.status(200).json({
      isAuthorized,
    });
  } catch (e) {
    console.log({ e, body: req.body });
    res.status(500).json({
      message: "Algo salió mal, intente nuevamente más tarde",
    });
  }
};

// Endpoint para obtener estadísticas de la cola
export const getQueueStats: RequestHandler = async (req, res) => {
  try {
    const stats = transactionQueueWithCallback.getStats();

    return res.status(200).json({
      ...stats,
      message: `Estado actual de la cola: ${stats.activeTransactions} transacciones activas, ${stats.queueLength} en cola, ${stats.totalTracked} total`,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Error al obtener estadísticas de la cola",
      error: e instanceof Error ? e.message : String(e),
    });
  }
};

const sendEmailNotification = async (transaction_id: string): Promise<void> => {
  try {
    console.log(
      `Ejecutando callback para enviar correo de transaction_id: ${transaction_id}`
    );

    // Buscar la reserva por transaction_id
    const reservation = await Reservation.findOne({
      where: {
        transaction_id: transaction_id,
      },
      include: [
        {
          model: Room,
          as: "room",
        },
        {
          model: Program,
          as: "program",
        },
      ],
    });

    if (!reservation) {
      console.log(
        `No se encontró ninguna reserva con el transaction_id: ${transaction_id}`
      );
      return;
    }

    // Verificar si la reserva está en estado PENDING o FAILED
    if (reservation.status !== "PENDING" && reservation.status !== "FAILED") {
      console.log(
        `La reserva con transaction_id: ${transaction_id} tiene estado: ${reservation.status}, no requiere notificación`
      );
      return;
    }

    // Verificar si ya se ha enviado un correo para esta reserva
    if (reservation.send_email_key && reservation.send_email_key !== "0") {
      console.log(
        `Ya se ha enviado un correo de notificación para la reserva con transaction_id: ${transaction_id}`
      );
      return;
    }

    // Configurar el transportador de correo electrónico
    const transporter = nodemailer.createTransport({
      host: "secure.emailsrvr.com",
      port: 465,
      secure: true,
      auth: {
        user: process.env.MAIL_USERNAME,
        pass: process.env.MAIL_PASSWORD,
      },
    });

    // Preparar los datos para el correo
    const adults =
      reservation.adults > 0
        ? `${reservation.adults} ${
            reservation.adults > 1 ? "adultos" : "adulto"
          }`
        : "";
    const children =
      reservation.children > 0
        ? `${reservation.children} ${
            reservation.children > 1 ? "niños" : "niño"
          }`
        : "";
    const infants =
      reservation.infants > 0
        ? `${reservation.infants} ${
            reservation.infants > 1 ? "infantes" : "infante"
          }`
        : "";

    // Generar HTML para la configuración de habitaciones
    const roomConfigurationHtml = reservation.room_configuration
      .split(",")
      .map((config, index) => {
        return `<tr>
          <td style="border: 1px solid #ddd; padding: 8px;">Habitación ${
            index + 1
          }</td>
          <td style="border: 1px solid #ddd; padding: 8px;">${config}</td>
        </tr>`;
      })
      .join("");

    // Generar el HTML del correo
    const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Alerta: Reserva en estado ${reservation.status}</title>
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
          <h1>Reserva no finalizada</h1>
        </div>
        
        <div class="alert">
          <strong>Atención:</strong> Esta reserva ha permanecido en estado ${
            reservation.status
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
              reservation.id
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Estado</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px; ${
              reservation.status === "FAILED"
                ? "color: red; font-weight: bold;"
                : ""
            }">${reservation.status}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Fecha de Creación</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${dayjs(
              reservation.purchase_date
            ).format("DD/MM/YYYY HH:mm:ss")}</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Orden ID</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.order_id || "N/A"
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Session ID</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.session_id || "N/A"
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Transacción ID</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.transaction_id || "N/A"
            }</td>
          </tr>
        </table>
        
        <h2>Información del Cliente</h2>
        <table>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Nombre</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.name
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Email</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.email
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Teléfono</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.phone
            }</td>
          </tr>
        </table>
        
        <h2>Detalles de la Estadía</h2>
        <table>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Check-in</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.start_date
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Check-out</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.end_date
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Programa</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.program?.name || "N/A"
            }</td>
          </tr>
          <tr>
            <td style="border: 1px solid #ddd; padding: 8px;"><strong>Habitación</strong></td>
            <td style="border: 1px solid #ddd; padding: 8px;">${
              reservation.Room?.name || "N/A"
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
            ).format(reservation.total_price)}</td>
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
          reservation.comment
            ? `
        <h2>Comentarios</h2>
        <p>${reservation.comment}</p>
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

    // Enviar el correo
    const mailOptions = {
      from: process.env.MAIL_USERNAME,
      to: ["alertaibe@jahuel.cl"],
      bcc: isProduction() ? ["alertaibe@jahuel.cl"] : ["alertaibe@jahuel.cl"],
      subject: `Alerta: Reserva #${reservation.id} en estado ${reservation.status} después de 30 minutos`,
      html: emailHtml,
      attachments: [
        {
          filename: "logo.jpg",
          path: path.resolve(__dirname, "../templates/logo-color.jpg"),
          cid: "logo@jahuel.cl",
        },
      ],
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(
      `Correo enviado para reserva ID ${reservation.id}:`,
      info.response
    );

    // Generar una marca de tiempo para la clave de correo electrónico
    const emailKey = Math.floor(Date.now() / 1000).toString();

    // Actualizar el registro de reserva con la clave de correo electrónico
    await reservation.update({
      send_email_key: emailKey,
    });
    console.log(
      `Actualizado send_email_key para reserva ID ${reservation.id} con valor ${emailKey}`
    );
  } catch (error) {
    console.error(
      `Error al enviar correo para transaction_id ${transaction_id}:`,
      error
    );
  }
};

export const checkTransactionStatusWithCallback: RequestHandler = async (
  req,
  res
) => {
  try {
    // Obtener el transaction_id del cuerpo de la solicitud
    const { transaction_id } = req.body;

    if (!transaction_id) {
      return res.status(400).json({
        message:
          "Se requiere el transaction_id para verificar el estado de la reserva",
      });
    }

    // Buscar la reserva por transaction_id
    const reservation = await Reservation.findOne({
      where: {
        transaction_id: transaction_id,
      },
      include: [
        {
          model: Room,
          as: "room",
        },
        {
          model: Program,
          as: "program",
        },
      ],
    });

    if (!reservation) {
      return res.status(404).json({
        message: `No se encontró ninguna reserva con el transaction_id: ${transaction_id}`,
      });
    }

    // Verificar si la reserva está en estado PENDING o FAILED
    if (reservation.status !== "PENDING" && reservation.status !== "FAILED") {
      return res.status(200).json({
        message: `La reserva con transaction_id: ${transaction_id} tiene estado: ${reservation.status}, no requiere notificación`,
      });
    }

    // Verificar si ya se ha enviado un correo para esta reserva
    if (reservation.send_email_key && reservation.send_email_key !== "0") {
      return res.status(200).json({
        message: `Ya se ha enviado un correo de notificación para la reserva con transaction_id: ${transaction_id}`,
      });
    }

    // Añadir la transacción a la cola con el callback para enviar el correo
    const queueStatus = transactionQueueWithCallback.addTransaction(
      transaction_id,
      sendEmailNotification
    );

    console.log(
      `Estado de la transacción ${transaction_id} en la cola:`,
      queueStatus
    );

    // Obtener la hora actual y calcular si han pasado 5 minutos desde la creación
    const currentTime = dayjs();
    const creationTime = dayjs(reservation.purchase_date);
    const minutesSinceCreation = currentTime.diff(creationTime, "minute");

    // Si la transacción está en cola, informar al cliente
    if (!queueStatus.isProcessing) {
      return res.status(202).json({
        message: `La transacción ${transaction_id} está en cola para ser procesada`,
        position: queueStatus.position,
        isNew: queueStatus.isNew,
        minutesSinceCreation,
      });
    }

    // Informar del tiempo restante
    const remainingMinutes = Math.ceil(
      (queueStatus.timeRemaining || 0) / (60 * 1000)
    );

    return res.status(200).json({
      message: `La transacción ${transaction_id} está siendo procesada`,
      timeRemaining: queueStatus.timeRemaining,
      remainingMinutes,
      isNew: queueStatus.isNew,
      minutesSinceCreation,
    });
  } catch (e) {
    console.error("Error al procesar la verificación de la transacción:", e);

    return res.status(500).json({
      message: "Error al procesar la verificación de la transacción",
      error: e instanceof Error ? e.message : String(e),
    });
  }
};
