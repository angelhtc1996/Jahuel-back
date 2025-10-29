import { Request, RequestHandler, Response } from "express";
import dayjs, { Dayjs } from "dayjs";
import Program, { ProgramModel } from "../models/program";
import Room from "../models/room";
import { DatabaseError, Op, QueryTypes } from "sequelize";
import RoomAvailabilities from "../models/room-availabilities";
import Availability from "../models/availability";
import Day from "../models/day";
import ProgramAvailabilities from "../models/program-availabilities";
import ProgramDays from "../models/program-days";
import SpecialDays from "../models/special-days";
import fs, { PathLike, WriteFileOptions } from "fs";
import ProgramRooms from "../models/program-rooms";
import db from "../database/sequelize";

type GetAvailableProgramsParams = {
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
};

export const getAvailablePrograms = async (req: Request, res: Response) => {
  try {
    const {
      startDate: userStartDate,
      endDate: userEndDate,
      adults = 0,
      children = 0,
    } = req.query as unknown as GetAvailableProgramsParams;
    let startDate = userStartDate;
    let endDate = userEndDate;
    let dayjsStartDate = dayjs(startDate);
    let dayjsEndDate = dayjs(endDate);

    const specialDay = await SpecialDays.findOne({
      where: {
        [Op.or]: [
          {
            start_date: {
              [Op.lte]: startDate,
            },
            end_date: {
              [Op.gt]: startDate,
            },
          },
          {
            start_date: {
              [Op.lt]: endDate,
            },
            end_date: {
              [Op.gte]: endDate,
            },
          },
          {
            start_date: {
              [Op.gte]: startDate,
            },
            end_date: {
              [Op.lte]: endDate,
            },
          },
        ],
      },
    });

    let isSpecialSuggestion = false;
    if (specialDay) {
      isSpecialSuggestion =
        specialDay.start_date !== userStartDate ||
        specialDay.end_date !== userEndDate;
      startDate = specialDay.start_date;
      endDate = specialDay.end_date;
      dayjsStartDate = dayjs(startDate);
      dayjsEndDate = dayjs(endDate);
    }

    const startDay = dayjsStartDate.day();
    const endDay = dayjsEndDate.day();

    let length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));
    let days = [];
    let weekDays = [] as Array<number>;
    days.push(startDate);
    weekDays.push(dayjs(startDate).day());
    for (let i = 1; i < length; i++) {
      const date = dayjs(startDate).add(i, "d");
      days.push(date.format("YYYY-MM-DD"));
      weekDays.push(date.day());
    }
    const pax = Number(adults) + Number(children);

    const isWeekend =
      length == 2 && weekDays.includes(5) && weekDays.includes(6);

    const getRooms = Room.findAll();
    const getRoomAvailabilities = Availability.findAll({
      include: [
        {
          model: RoomAvailabilities,
          as: "room_availabilities",
        },
      ],
      where: {
        date: { [Op.in]: days },
      },
    });

    const getPrograms = Program.findAll({
      include: [
        {
          model: Room,
          as: "rooms",
        },
        {
          model: ProgramDays,
          as: "program_days",
          include: [
            {
              model: Day,
              as: "day",
            },
          ],
        },
      ],
      where: {
        is_active: true,
      },
    });

    const getProgramsAvailabilities = ProgramAvailabilities.findAll({
      where: {
        start: {
          [Op.lt]: endDate,
        },
        end: {
          [Op.gte]: endDate,
        },
      },
    });

    let [rooms, roomAvailabilities, programs, programsAvailabilities] =
      await Promise.all([
        getRooms,
        getRoomAvailabilities,
        getPrograms,
        getProgramsAvailabilities,
      ]);

    if (specialDay) {
      programs = programs.filter((p) => p.is_special_day);
    }

    programs = programs.filter((p) => {
      if (p.hasAvailability) {
        const currentProgramAvailability = programsAvailabilities.find(
          (pa) => pa.program_id === p.id
        );
        return !!currentProgramAvailability;
      }
      return true;
    });
    let someProgramIsInvalid = false;
    programs = programs.filter((p) => {
      if (p.program_days) {
        const programDays = p.program_days.map((d) => ({
          dayNumber: d.day?.day_number,
          allowedCheckin: d.is_checkin_allowed,
          allowedCheckout: d.is_checkout_allowed,
        }));
        let filter = false;
        const programStartDay = programDays.find(
          (d) => d.dayNumber === startDay
        );

        const programEndDay = programDays.find((d) => d.dayNumber === endDay);
        if (p.duration > 0 && p.duration !== length) {
          filter = true;
        }

        if (
          !isSpecialSuggestion &&
          (!programStartDay?.allowedCheckin || !programEndDay?.allowedCheckout)
        ) {
          filter = true;
        }

        weekDays.forEach((d) => {
          if (!programDays.some((day) => day.dayNumber === d)) {
            filter = true;
          }
        });
        return !filter;
      }
      return true;
    });

    if (programs.length > 0) {
      const roomsIds = rooms.map((room) => room.get("id"));
      let availableRoomsIds = [...roomsIds];
      roomAvailabilities.forEach((item) => {
        const roomAvailability = item.get();
        const roomsInDay =
          roomAvailability.room_availabilities.map(
            (r: any) => r.dataValues.room_id as number
          ) || [];
        const filterRooms = [] as Array<number>;
        for (let i = 0; i < availableRoomsIds.length; i++) {
          const roomAv = roomAvailability.room_availabilities.find(
            (r: any) => r.dataValues.room_id === availableRoomsIds[i]
          );
          const room = rooms.find((r) => r.id === availableRoomsIds[i]);
          if (roomAv) {
            if (roomAv.dataValues.available_rooms === 0) {
              filterRooms.push(availableRoomsIds[i]);
            }
            if (room) {
              const neededRooms = Math.ceil(pax / room.max_occupants);
              if (roomAv.dataValues.available_rooms < neededRooms) {
                filterRooms.push(availableRoomsIds[i]);
              }
            }
          }
          if (
            !filterRooms.includes(availableRoomsIds[i]) &&
            !roomsInDay.includes(availableRoomsIds[i])
          ) {
            filterRooms.push(availableRoomsIds[i]);
          }
        }
        availableRoomsIds = availableRoomsIds.filter(
          (id) => !filterRooms.includes(id)
        );
      });
      const filteredPrograms = programs.filter((item) => {
        let programRoomIds =
          item.rooms?.map((r) => r.id) || ([] as Array<number>);
        let filteredRoomIds = [...programRoomIds];
        programRoomIds.forEach((id) => {
          if (!availableRoomsIds.includes(id)) {
            filteredRoomIds = filteredRoomIds.filter((roomId) => roomId !== id);
          }
        });

        return filteredRoomIds.length > 0;
      });

      let fechaLimite = new Date("2024-03-03").getTime();
      let fechaActual = new Date(startDate).getTime();
      let filteredProgram =
        fechaActual > fechaLimite
          ? filteredPrograms.filter((program) => program.dataValues.id !== 3)
          : filteredPrograms;

      res.status(200).json({
        programs: isSpecialSuggestion
          ? filteredPrograms.map((fp) => {
              const availability = programsAvailabilities.find(
                (pa) => pa.program_id === fp.id
              );
              return {
                ...fp.get({ plain: true }),
                start_date: availability?.start,
                end_date: availability?.end,
              };
            })
          : filteredProgram,
        startDate: specialDay?.start_date,
        endDate: specialDay?.end_date,
        suggested: isSpecialSuggestion,
      });
    } else {
      const daysNumber = [];
      for (let i = 0; i < length; i++) {
        daysNumber.push(dayjsStartDate.add(i, "d").day());
      }

      // esto solo aplica para determinar programa viernes-domingo
      // se deberá extrapolar a más programas de ser necesario
      const startDay = dayjsStartDate.day();
      const suggestedStartDateCalculator = (
        startDay: number,
        dayjsDate: Dayjs
      ) => {
        if (startDay === 0) {
          return dayjsDate.add(-2, "d");
        }
        if (startDay === 6) {
          return dayjsDate.add(-1, "d");
        }

        return dayjsDate.add(5 - startDay, "d");
      };

      const suggestedStartDate = suggestedStartDateCalculator(
        startDay,
        dayjsStartDate
      );
      console.log(suggestedStartDate);
      const suggestedDays: string[] = [];
      for (let i = 0; i < 2; i++) {
        suggestedDays.push(suggestedStartDate.add(i, "d").format("YYYY-MM-DD"));
      }

      const programPromise = Program.findAll({
        where: {
          suggested: true,
        },
        include: [
          {
            model: ProgramDays,
            where: {
              day_id: {
                [Op.in]: daysNumber,
              },
            },
          },
          {
            model: Room,
            as: "rooms",
          },
        ],
      });

      const getRooms = Room.findAll();
      const getRoomAvailabilities = Availability.findAll({
        include: [
          {
            model: RoomAvailabilities,
            as: "room_availabilities",
          },
        ],
        where: {
          date: { [Op.in]: suggestedDays },
        },
      });

      let [programs, roomAvailabilities, rooms] = await Promise.all([
        programPromise,
        getRoomAvailabilities,
        getRooms,
      ]);

      programs = programs.filter((p) => {
        // usar el duration acá desde la bbdd
        if (p.hasAvailability) {
          const currentProgramAvailability = programsAvailabilities.find(
            (pa) => pa.program_id === p.id
          );
          return !!currentProgramAvailability;
        }
        return true;
      });

      const roomsIds = rooms.map((room) => room.get("id"));
      let availableRoomsIds = [...roomsIds];

      roomAvailabilities.forEach((item) => {
        const roomAvailability = item.get();
        const roomsInDay =
          roomAvailability.room_availabilities.map(
            (r: any) => r.dataValues.room_id as number
          ) || [];
        const filterRooms = [] as Array<number>;
        for (let i = 0; i < availableRoomsIds.length; i++) {
          const roomAv = roomAvailability.room_availabilities.find(
            (r: any) => r.dataValues.room_id === availableRoomsIds[i]
          );
          const room = rooms.find((r) => r.id === availableRoomsIds[i]);
          if (roomAv) {
            if (roomAv.dataValues.available_rooms === 0) {
              filterRooms.push(availableRoomsIds[i]);
            }
            if (room) {
              const neededRooms = Math.ceil(pax / room.max_occupants);
              if (roomAv.dataValues.available_rooms < neededRooms) {
                filterRooms.push(availableRoomsIds[i]);
              }
            }
          }
          if (
            !filterRooms.includes(availableRoomsIds[i]) &&
            !roomsInDay.includes(availableRoomsIds[i])
          ) {
            filterRooms.push(availableRoomsIds[i]);
          }
        }
        availableRoomsIds = availableRoomsIds.filter(
          (id) => !filterRooms.includes(id)
        );
      });

      const filteredPrograms = programs.filter((item) => {
        let programRoomIds =
          item.rooms?.map((r) => r.id) || ([] as Array<number>);
        let filteredRoomIds = [...programRoomIds];

        programRoomIds.forEach((id) => {
          if (!availableRoomsIds.includes(id)) {
            filteredRoomIds = filteredRoomIds.filter((roomId) => roomId !== id);
          }
        });
        return filteredRoomIds.length > 0;
      });
      console.log(
        "===========================",
        filteredPrograms,
        " ==========================="
      );
      const lastDay = (suggestedDays as string[]).pop();
      res.status(200).json({
        programs: filteredPrograms.map((fp) => {
          return {
            ...fp.get({ plain: true }),
            start_date: suggestedStartDate.format("YYYY-MM-DD"),
            end_date: dayjs(lastDay).add(1, "d").format("YYYY-MM-DD"),
          };
        }),
        suggested: true,
      });
    }
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getAllPrograms: RequestHandler = async (req, res) => {
  try {
    const programs = await Program.findAll({
      include: {
        model: ProgramDays,
        as: "program_days",
      },
    });
    res.status(200).json(programs);
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const createProgram: RequestHandler = async (req, res) => {
  try {
    const program = req.body;
    const newProgram = await Program.create(program);
    if (program.program_days.length > 0) {
      const programDays = await ProgramDays.bulkCreate(
        program.program_days.map((value: number) => ({
          program_id: newProgram.id,
          day_id: value,
        }))
      );
    }
    res.status(200).send({
      program: newProgram,
      message: "ok",
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.log(e);
    res.status(500).json({
      message: error.message,
    });
  }
};

/*export const updateProgram: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const updateProgramParameters = req.body;
    const program = await Program.findByPk(id);

    if (!program) {
      return res.status(404).json({
        message: "Program not found",
      });
    }

    program.update({ ...updateProgramParameters });
    res.status(200).send({
      program: program.get(),
      message: "ok",
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};*/

export const updateProgram: RequestHandler = async (req, res) => {
  try {
    const { id } = req.params;
    const updateProgramParameters = req.body;
    const program = await Program.findByPk(id);

    if (!program) {
      return res.status(404).json({
        message: "Program not found",
      });
    }

    let newFilePath = null;
    let imageUpdate = false;

    // Verifica si hay una imagen subida
    if (updateProgramParameters.upload?.photo) {
      const base64String = updateProgramParameters.upload.photo;

      if (
        !base64String.startsWith("data:image/png;base64,") &&
        !base64String.startsWith("data:image/jpeg;base64,")
      ) {
        console.error("La cadena base64 no está correctamente formateada.");
        return;
      }

      const base64Data = base64String.split(",")[1];
      newFilePath =
        "/home/jahuel-pagos/htdocs/pagos.jahuel.cl/build/images/" +
        updateProgramParameters.upload.name;
      imageUpdate = true;

      fs.writeFile(newFilePath, base64Data, { encoding: "base64" }, (err) => {
        if (err) {
          console.error("Error writing file:", err);
        } else {
          console.log("File created successfully");
        }
      });
    }

    // Prepara los campos de actualización
    const updateFields = { ...updateProgramParameters };
    if (imageUpdate) {
      updateFields.image = updateProgramParameters.upload.name; // Actualiza el adasasascampo image con la nueva ruta del archivo
    }

    // Actualiza el programa
    try {
      await program.update(updateFields);
      res.status(200).send({
        program: program.get(),
        message: "ok",
      });
    } catch (e) {
      console.error(e);
      res.status(500).json({
        message: "An error occurred while updating the program.",
      });
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({
      message: "An error occurred while processing the request.",
    });
  }
};

export const deleteProgram: RequestHandler = async (
  req: Request,
  res: Response
) => {
  const transaction = await db.transaction();

  try {
    const { id } = req.params;

    const program = await Program.findByPk(id);

    if (!program) {
      await transaction.rollback();
      return res.status(404).json({
        message: "Program not found",
      });
    }

    // Eliminar en orden de dependencias
    await ProgramRooms.destroy({
      where: { program_id: id },
      transaction,
    });

    await ProgramDays.destroy({
      where: { program_id: id },
      transaction,
    });

    await ProgramAvailabilities.destroy({
      where: { program_id: id },
      transaction,
    });

    await program.destroy({ transaction });

    await transaction.commit();

    res.status(200).json({
      STATUS_CODES: res.status,
      message: "Program deleted successfully",
      deletedProgramId: id,
    });
  } catch (e: unknown) {
    await transaction.rollback();

    const error = e as DatabaseError;
    console.error("Error deleting program:", error);

    res.status(500).json({
      message: error.message || "An error occurred while deleting the program",
    });
  }
};
