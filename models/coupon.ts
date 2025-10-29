import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from "sequelize";
import db from "../database/sequelize";
import Program from "./program";


export interface CouponModel extends Model<InferAttributes<CouponModel>, InferCreationAttributes<CouponModel>> {
  id: CreationOptional<number>
  code: string
  start_date: string
  end_date: string
  discount: number,
  program_id: number
}

const Coupon = db.define<CouponModel>('coupons', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    allowNull: false,
    autoIncrement: true,
  },
  code: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  start_date: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  end_date: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  discount: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  program_id: {
    type: DataTypes.INTEGER,
    references: { model: Program, key: 'id' }
  }
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false,
}) 

export default Coupon;