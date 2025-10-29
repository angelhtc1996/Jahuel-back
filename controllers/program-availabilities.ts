import { RequestHandler, Router } from "express";
import ProgramAvailabilities, {
  ProgramAvailabilitiesModel,
} from "../models/program-availabilities";
import { Op } from "sequelize";

const router = Router();

export const createProgramAvailabilities: RequestHandler = async (req, res) => {
  try {
    const programAvailability = await ProgramAvailabilities.create(req.body);
    return res.status(201).json(programAvailability);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const getProgramAvailabilitiesByProgramId: RequestHandler = async (
  req,
  res
) => {
  try {
    const { id } = req.params;
    const programAvailabilities = await ProgramAvailabilities.findAll({
      where: {
        program_id: {
          [Op.eq]: id,
        },
      },
    });
    return res.status(200).json(programAvailabilities);
  } catch (error) {
    console.log(error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const getAllProgramAvailabilities: RequestHandler = async (req, res) => {
  try {
    const programAvailabilities = await ProgramAvailabilities.findAll();
    return res.status(200).json(programAvailabilities);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const updateProgramAvailabilitie: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const programAvailability = await ProgramAvailabilities.findByPk(id);

    if (!programAvailability) {
      return res.status(404).json({
        message: "ProgramAvailability not found",
      });
    }

    programAvailability.update(req.body);
    return res.status(200).json(programAvailability);
  } catch (error) {
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const deleteProgramAvailability: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;

    const programAvailability = await ProgramAvailabilities.findByPk(id);

    if (!programAvailability) {
      return res
        .status(404)
        .json({ message: "Disponibilidad de programa no encontrada" });
    }

    await programAvailability.destroy();

    res
      .status(200)
      .json({ message: "Disponibilidad de programa eliminada correctamente" });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ message: "Error al eliminar la Disponibilidad de programa" });
  }
};
