import { Request, Response } from "express";
import { DatabaseError } from "sequelize";
import Availability from "../models/availability";
import Program from "../models/program";

export const getAvailabilities = async (req: Request, res: Response) => {
  try {
    const availabilities = await Availability.findAll({
      include: [{
        model: Program,
        as: 'Programs',
      }]
    });
    res.status(200).json({
      availabilities
    });
  }
  catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message
    });
  }

}