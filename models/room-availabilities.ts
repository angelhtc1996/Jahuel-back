import { DataTypes, InferAttributes, InferCreationAttributes, Model } from "sequelize";
import db from "../database/sequelize";
import Availability from "./availability";
import Room, { RoomModel } from "./room";

export interface RoomAvailabilitiesModel extends Model<InferAttributes<RoomAvailabilitiesModel>, InferCreationAttributes<RoomModel>> {
  // Some fields are optional when calling UserModel.create() or UserModel.build()
  room_id: number,
  availability_id: string,
  available_rooms: number,
  room?: RoomModel,
}

const RoomAvailabilities = db.define<RoomAvailabilitiesModel>('room_availabilities', {
  room_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    references: { model: Room, key: 'id' }
  },
  availability_id: {
    type: DataTypes.DATEONLY,
    primaryKey: true,
    references: { model: Availability, key: 'date' }
  },
  available_rooms: {
    type: DataTypes.INTEGER,
  }
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
})

export default RoomAvailabilities;