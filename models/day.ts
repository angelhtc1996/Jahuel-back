import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model, NonAttribute } from "sequelize";
import db from "../database/sequelize";
import { ProgramModel } from "./program";
import { RoomModel } from "./room";

export interface DayModel extends Model<InferAttributes<RoomModel>, InferCreationAttributes<RoomModel>> {
  day_number: number,
  day: string,
  programs?: NonAttribute<ProgramModel[]>
}

const Day = db.define('days', {
  day_number: {
    type: DataTypes.NUMBER,
    primaryKey: true,
    unique: true
  },
  day: {
    type: DataTypes.STRING,
    unique: true
  }
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
});

export default Day;