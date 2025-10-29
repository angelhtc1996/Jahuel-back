import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model, NonAttribute } from "sequelize";
import db from "../database/sequelize";
import Program from "./program";
import Room, { RoomModel } from "./room";

export interface ProgramRoomsModel extends Model<InferAttributes<ProgramRoomsModel>, InferCreationAttributes<ProgramRoomsModel>> {
  program_id: number,
  room_id: number,
  start_date: string,
  end_date: string,
  additional_price: number,
  single_price: number,
  double_price: number,
  room?: NonAttribute<RoomModel>
}

const ProgramRooms = db.define<ProgramRoomsModel>('program_rooms', {
  program_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    references: { model: Program, key: 'id' }
  },
  room_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    references: { model: Room, key: 'id' }
  },
  start_date: {
    type: DataTypes.DATEONLY,
    primaryKey: true,
  },
  end_date: {
    type: DataTypes.DATEONLY,
    primaryKey: true,
  },
  additional_price: {
    type: DataTypes.NUMBER,
    allowNull: false,
    defaultValue: 0
  },
  single_price: {
    type: DataTypes.NUMBER,
    allowNull: false,
    defaultValue: 0
  },
  double_price: {
    type: DataTypes.NUMBER,
    allowNull: false,
  },
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
});

export default ProgramRooms;