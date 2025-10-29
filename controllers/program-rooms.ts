import { RequestHandler } from "express";
import { DatabaseError, Op } from "sequelize";
import ProgramRooms from "../models/program-rooms";

export const getProgramRoomsById: RequestHandler = async (req, res) => {
  try {
    const { programId } = req.params;

    const programRooms = await ProgramRooms.findAll({
      where: {
        program_id: programId
      }
    });
    res.status(200).send({
      programRooms,
    })
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message
    });
  }
}

export const createProgramRoom: RequestHandler = async (req, res) => {
  try {
    const programRoom  = req.body;

    const programRooms = await ProgramRooms.create(programRoom);
    res.status(200).send({
      programRooms,
    })
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message
    });
  }
}

export const updateProgramRoom: RequestHandler = async (req, res) => {
  try {
    const { room_id, program_id, start_date, end_date  } = req.body;

    const programRoom = await ProgramRooms.findOne({
      where: {
        room_id: {
          [Op.eq]: room_id
        },
        program_id: {
          [Op.eq]: program_id
        },
        start_date: {
          [Op.eq]: start_date
        },
        end_date: {
          [Op.eq]: end_date
        },
      }
    });
    
    if (!programRoom) {
      return res.status(404).json({ message: 'Tarifa no encontrada' });
    }

    await programRoom.update(req.body);

    res.status(200).json({ message: 'Tarifa editada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al editar tarifa' });
  }
}

export const deleteProgramRoom: RequestHandler = async (req, res) => {
  try {
    const { room_id, program_id, start_date, end_date } = req.body;

    const programRoom = await ProgramRooms.findOne({
      where: {
        room_id,
        program_id,
        start_date,
        end_date,
      }
    });
    
    if (!programRoom) {
      return res.status(404).json({ message: 'Tarifa no encontrada' });
    }

    await programRoom.destroy();

    res.status(200).json({ message: 'Tarifa eliminada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al eliminar tarifa' });
  }
}