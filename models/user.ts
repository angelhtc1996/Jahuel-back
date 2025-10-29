import { DataTypes, InferAttributes, InferCreationAttributes, Model } from "sequelize";
import db from "../database/sequelize";


export interface UserModel extends Model<InferAttributes<UserModel>, InferCreationAttributes<UserModel>> {
  username: string,
  password: string,
  token: string
}

const User = db.define<UserModel>('users', {
  username: {
    type: DataTypes.STRING,
    primaryKey: true,
    unique: true,
  },
  password: {
    type: DataTypes.STRING,
    unique: true,
  },
  token: {
    type: DataTypes.STRING,
    unique: true,
  },
}, {
  timestamps: false
});

export default User;