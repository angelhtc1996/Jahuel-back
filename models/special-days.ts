import { DataTypes, InferAttributes, InferCreationAttributes, Model } from "sequelize";
import db from "../database/sequelize";


export interface SpecialDaysModel extends Model<InferAttributes<SpecialDaysModel>, InferCreationAttributes<SpecialDaysModel>> {
  id: number
  start_date: string
  end_date: string
  description: string
}

const SpecialDays = db.define<SpecialDaysModel>('special_days', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  start_date: {
    type: DataTypes.DATEONLY,
  },
  end_date: {
    type: DataTypes.DATEONLY,
  },
  description: {
    type: DataTypes.STRING,
  },

}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
})

export default SpecialDays;

