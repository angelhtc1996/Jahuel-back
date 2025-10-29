import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from "sequelize";
import db from "../database/sequelize";
import { ProgramModel } from "./program";
import { RoomModel } from "./room";

export interface ReservationModel
  extends Model<
    InferAttributes<ReservationModel>,
    InferCreationAttributes<ReservationModel>
  > {
  id: CreationOptional<number>;
  name: string;
  phone: string;
  email: string;
  order_id: string;
  session_id: string;
  transaction_id: string;
  status: string;
  adults: number;
  children: number;
  infants: number;
  room_id: number;
  number_of_rooms: number;
  number_of_extra_beds: number;
  program_id: number;
  total_price: number;
  start_date: string;
  end_date: string;
  room_configuration: string;
  comment: string;
  program?: ProgramModel;
  Room?: RoomModel;
  purchase_date: string;
  send_email?: string;
  send_email_key?: string;
}

const Reservation = db.define<ReservationModel>(
  "reservations",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    order_id: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    session_id: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    transaction_id: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "PENDING",
    },
    adults: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    children: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    infants: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    room_id: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    number_of_rooms: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    number_of_extra_beds: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    program_id: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    total_price: {
      type: DataTypes.INTEGER,
      unique: false,
      allowNull: false,
    },
    start_date: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    end_date: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    room_configuration: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    comment: {
      type: DataTypes.STRING,
      unique: false,
      allowNull: false,
    },
    purchase_date: {
      type: DataTypes.STRING,
      unique: false,
    },
    send_email: {
      type: DataTypes.STRING,
      unique: false,
    },
    send_email_key: {
      type: DataTypes.STRING,
      unique: false,
    },
  },
  {
    timestamps: true,
  }
);
export default Reservation;
async function initializeModels() {
  await Reservation.sync({ alter: false });
  console.log("La tabla para el modelo Reservation fue recien creada!");
}

initializeModels();
