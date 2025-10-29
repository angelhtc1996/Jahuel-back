import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, IntegerDataType, Model, NonAttribute } from "sequelize";
import db from "../database/sequelize";
import Day, { DayModel } from "./day";
import Program from "./program";

export interface ProgramDaysModel extends Model<InferAttributes<ProgramDaysModel>, InferCreationAttributes<ProgramDaysModel>> {
  program_id: number
  day_id: number
  is_checkin_allowed: boolean
  is_checkout_allowed: boolean
  day?: NonAttribute<DayModel>
}

const ProgramDays = db.define<ProgramDaysModel>('program_days', {
  program_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    references: { model: Program, key: 'id' }
  },
  day_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    references: { model: Day, key: 'dayNumber' }
  },
  is_checkin_allowed: {
    type: DataTypes.BOOLEAN
  },
  is_checkout_allowed: {
    type: DataTypes.BOOLEAN
  }
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
});

export default ProgramDays;