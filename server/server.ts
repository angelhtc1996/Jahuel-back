import cors from "cors";
import "dotenv/config";
import express, { Application } from "express";
import swaggerUi from "swagger-ui-express";
import db from "../database/sequelize";
import "../models/associations";
import router from "../routes";
import * as swaggerDocument from "../swagger.json";
import { isProduction } from "../utils/helpers";

class Server {
  private app: Application;
  private port: string;

  constructor() {
    this.app = express();
    this.port = process.env.PORT || "8080";
    this.middlewares();
    this.connect();
    this.routes();
  }

  routes() {
    this.app.use("/", router);
    this.app.use(
      "/api-docs",
      swaggerUi.serve,
      swaggerUi.setup(swaggerDocument)
    );
  }

  middlewares() {
    const allowedOrigins = isProduction()
      ? [
          "http://pagos.jahuel.cl",
          "https://pagos.jahuel.cl",
          "https://jahuelqa.worksangeldesign.com",
          "http://jahuelqa.worksangeldesign.com",
          "*",
          "https://pagosqa.fwh.cl/",
          "http://pagosqa.fwh.cl/",
          "http://react-qa.fwh.cl/",
          "https://react-qa.fwh.cl/",
        ]
      : [
          "http://localhost:3000",
          "http://pagos.jahuel.cl",
          "https://pagos.jahuel.cl",
          "https://jahuelqa.worksangeldesign.com",
          "http://jahuelqa.worksangeldesign.com",
          "*",
          "https://pagosqa.fwh.cl/",
          "http://pagosqa.fwh.cl/",
          "https://react-qa.fwh.cl/",
          "http://react-qa.fwh.cl/",
        ];

    const options: cors.CorsOptions = {
      origin: allowedOrigins,
    };
    this.app.use(cors(options));
    this.app.use(express.json());
    this.app.use(express.json({ limit: "2mb" }));
    this.app.use(express.static("public"));
  }

  ssl() {}

  async connect() {
    try {
      await db.authenticate();
      // console.log("DB Connected");
    } catch (e) {
      if (e instanceof Error) {
        throw new Error(e.message);
      }
    }
  }

  listen() {
    console.log({ isProduction: isProduction() });
    //const keypath = "/etc/letsencrypt/live/api.jahuel.cl/privkey.pem";
    // const certpath = "/etc/letsencrypt/live/api.jahuel.cl/cert.pem";
    this.app.listen(this.port);
    console.log("This is port: " + this.port);
  }
}

export default Server;
