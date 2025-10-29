import db from "../database/sequelize";
import { ProgramModel } from './program';
import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model, NonAttribute } from "sequelize";
import { ProgramRoomsModel } from "./program-rooms";

export interface RoomModel extends Model<InferAttributes<RoomModel>, InferCreationAttributes<RoomModel>> {
  id: CreationOptional<number>;
  name: string
  pluralName: string,
  image: string
  type: string
  description: string
  min_occupants: number
  max_occupants: number
  can_add_rooms: boolean
  is_active: boolean;
  programs?: NonAttribute<ProgramModel[]>,
  program_rooms?: NonAttribute<ProgramRoomsModel[]>
}

const Room = db.define<RoomModel>('rooms', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    allowNull: false,
    autoIncrement: true,
  },
  type: {
    type: DataTypes.STRING,
    unique: true,
    allowNull: false,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  pluralName: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  image: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  description: {
    type: DataTypes.STRING,
  },
  min_occupants: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  max_occupants: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  is_active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  can_add_rooms: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  }
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
});

export default Room;