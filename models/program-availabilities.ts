import { DataTypes, InferAttributes, InferCreationAttributes, Model } from "sequelize";
import db from "../database/sequelize";
import Availability from "./availability";
import Program, { ProgramModel } from "./program";

export interface ProgramAvailabilitiesModel extends Model<InferAttributes<ProgramAvailabilitiesModel>, InferCreationAttributes<ProgramAvailabilitiesModel>> {
  id: number,
  program_id: number,
  start: string,
  end: string,
}

const ProgramAvailabilities = db.define<ProgramAvailabilitiesModel>('program_availabilities', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    allowNull: false,
    autoIncrement: true,
  },
  program_id: {
    type: DataTypes.INTEGER,
    references: { model: Program, key: 'id' }
  },
  start: {
    type: DataTypes.STRING,
    allowNull: false
  },
  end: {
    type: DataTypes.STRING,
    allowNull: false
  },

}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
})

export default ProgramAvailabilities;