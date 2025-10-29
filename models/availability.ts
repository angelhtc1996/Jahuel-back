import { DataTypes } from "sequelize";
import db from "../database/sequelize";

const Availability = db.define('availabilities', {
  date: {
    type: DataTypes.DATEONLY,
    unique: true,
    primaryKey: true,
  },
}, {
  timestamps: false,
  createdAt: false,
  updatedAt: false
});

export default Availability;