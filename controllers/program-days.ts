import { RequestHandler } from "express";
import { DatabaseError, Op } from "sequelize";
import ProgramDays, { ProgramDaysModel } from "../models/program-days";
import Day from "../models/day";

export const getProgramDaysByProgramId: RequestHandler = async (req, res) => {
  try {
    console.log(req);
    const { programId } = req.params;
    let programDays = await ProgramDays.findAll({
      where: {
        program_id: programId,
      },
      include: [
        {
          model: Day,
          as: "day",
        },
      ],
    });

    if (programDays[0]?.day?.day_number === 0) {
      programDays = [...programDays.splice(1), programDays[0]];
    }

    res.status(200).json({
      programDays,
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message,
    });
  }
};

export const updateProgramDay: RequestHandler = async (req, res) => {
  try {
    const { program_id, day_id, is_checkin_allowed, is_checkout_allowed } =
      req.body;
    const updatedProgramDay = await ProgramDays.update(
      { is_checkin_allowed, is_checkout_allowed },
      {
        where: {
          program_id,
          day_id,
        },
      }
    );

    res.status(200).json({
      programDay: updatedProgramDay,
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message,
    });
  }
};

export const createProgramDay: RequestHandler = async (req, res) => {
  try {
    const { program_day } = req.body;
    console.log({ program_day });
    const newProgramDay = await ProgramDays.create(program_day);
    res.status(200).json({
      programDay: newProgramDay,
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message,
    });
  }
};
