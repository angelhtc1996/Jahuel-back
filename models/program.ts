import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from "sequelize";
import db from "../database/sequelize";
import { DayModel } from "./day";
import { RoomModel } from "./room";
import { ProgramDaysModel } from "./program-days";

export interface ProgramModel
  extends Model<
    InferAttributes<ProgramModel>,
    InferCreationAttributes<ProgramModel>
  > {
  id: CreationOptional<number>;
  name: string;
  description: string;
  details: string;
  image: string;
  not_allowed: string;
  duration: number;
  is_active: boolean;
  rooms?: NonAttribute<RoomModel[]>;
  days?: NonAttribute<DayModel[]>;
  program_days?: NonAttribute<ProgramDaysModel[]>;
  hasAvailability?: boolean;
  suggested?: boolean;
  is_special_day?: boolean;
  general_terms?: string;
  cancellation_policies?: string;
}

const Program = db.define<ProgramModel>(
  "programs",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      allowNull: false,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    image: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
    },
    details: {
      type: DataTypes.TEXT,
    },
    not_allowed: {
      type: DataTypes.TEXT,
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    hasAvailability: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    suggested: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    is_special_day: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    general_terms: {
      type: DataTypes.TEXT,
    },
    cancellation_policies: {
      type: DataTypes.TEXT,
    },
  },
  {
    timestamps: false,
    createdAt: false,
    updatedAt: false,
  }
);

export default Program;
