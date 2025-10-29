import dayjs from "dayjs";
import { Request, Response } from "express";
import { DatabaseError, Op } from "sequelize";
import Availability from "../models/availability";
import Program from "../models/program";
import ProgramRooms from "../models/program-rooms";
import Room from "../models/room";
import RoomAvailabilities from "../models/room-availabilities";

type GetAvailableRoomsByProgramParams = {
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  infants: number;
};

type RoomValues = {
  id: number;
  guests: number;
  name: string;
  image: string;
  pluralName: string;
  hasExtraBed: boolean;
  price: number;
  additionalBedPrice: number;
  canSelectConfiguration: boolean;
};

type RoomSelection = {
  [id: number]: Array<RoomValues>;
};

export const getRooms = async (req: Request, res: Response) => {
  try {
    const rooms = await Room.findAll();
    res.status(200).json({
      rooms,
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getAvailableRoomsByProgram = async (
  req: Request,
  res: Response
) => {
  try {
    const { id } = req.params;
    const {
      startDate,
      endDate,
      adults = 0,
      children = 0,
      infants = 0,
    } = req.query as unknown as GetAvailableRoomsByProgramParams;

    const dayjsStartDate = dayjs(startDate);
    const dayjsEndDate = dayjs(endDate);
    const length = Math.ceil(dayjsEndDate.diff(dayjsStartDate, "d", true));
    const days = [];
    days.push(startDate);
    for (let i = 1; i < length; i++) {
      days.push(dayjs(startDate).add(i, "d").format("YYYY-MM-DD"));
    }
    const pax = Number(adults) + Number(children);

    const getRooms = Room.findAll({
      include: [
        {
          model: Program,
          as: "programs",
          where: {
            id,
          },
        },
        {
          model: ProgramRooms,
          as: "program_rooms",
          where: {
            start_date: {
              [Op.lte]: endDate,
            },
            end_date: {
              [Op.gte]: endDate,
            },
          },
        },
      ],
    });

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

    const [rooms, roomAvailabilities] = await Promise.all([
      getRooms,
      getRoomAvailabilities,
    ]);

    if (roomAvailabilities.length < length) {
      return res.status(404).json({
        message: `There's no availability for dates ${startDate} - ${endDate}`,
      });
    }

    const roomsIds = rooms.map((room) => room.get("id"));
    let availableRoomsIds = [...roomsIds];
    if (infants) {
      availableRoomsIds.splice(0, infants);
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

      const filteredRooms = rooms.filter((r) =>
        availableRoomsIds.includes(r.id)
      );
      const response = {} as RoomSelection;
      filteredRooms.forEach((r) => {
        response[r.id] = [];
        let guests = pax;
        const numberOfRooms = Math.ceil(pax / r.max_occupants);
        for (let i = 0; i < numberOfRooms; i++) {
          response[r.id].push({
            id: r.id,
            price: 0,
            additionalBedPrice: 0,
            guests: 0,
            hasExtraBed: false,
            name: r.name,
            pluralName: r.pluralName,
            image: r.image,
            canSelectConfiguration: !r.name.toLowerCase().includes("vip"),
          });
        }

        while (guests > 0) {
          response[r.id][guests % numberOfRooms].guests += 1;
          guests -= 1;
        }

        for (let i = 0; i < numberOfRooms; i++) {
          response[r.id].forEach(
            (room) =>
              (room.hasExtraBed =
                room.guests === r.max_occupants && r.can_add_rooms)
          );
        }

        for (let i = 0; i < numberOfRooms; i++) {
          response[r.id].forEach((room) => {
            const prices = r.program_rooms?.find(
              (pr) => pr.program_id === Number(id) && pr.room_id === r.id
            );
            if (prices) {
              room.price =
                room.guests > 1 ? prices.double_price : prices.single_price;
              room.additionalBedPrice =
                room.guests === r.max_occupants && room.hasExtraBed
                  ? prices.additional_price
                  : 0;
            } else {
              delete response[r.id];
            }
          });
        }
      });
    }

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

    const filteredRooms = rooms.filter((r) => availableRoomsIds.includes(r.id));
    const response = {} as RoomSelection;
    filteredRooms.forEach((r) => {
      response[r.id] = [];
      let guests = pax;
      const numberOfRooms = Math.ceil(pax / r.max_occupants);
      for (let i = 0; i < numberOfRooms; i++) {
        response[r.id].push({
          id: r.id,
          price: 0,
          additionalBedPrice: 0,
          guests: 0,
          hasExtraBed: false,
          name: r.name,
          pluralName: r.pluralName,
          image: r.image,
          canSelectConfiguration: !r.name.toLowerCase().includes("vip"),
        });
      }

      while (guests > 0) {
        response[r.id][guests % numberOfRooms].guests += 1;
        guests -= 1;
      }

      for (let i = 0; i < numberOfRooms; i++) {
        response[r.id].forEach(
          (room) =>
            (room.hasExtraBed =
              room.guests === r.max_occupants && r.can_add_rooms)
        );
      }

      for (let i = 0; i < numberOfRooms; i++) {
        response[r.id].forEach((room) => {
          const prices = r.program_rooms?.find(
            (pr) => pr.program_id === Number(id) && pr.room_id === r.id
          );
          if (prices) {
            room.price =
              room.guests > 1 ? prices.double_price : prices.single_price;
            room.additionalBedPrice =
              room.guests === r.max_occupants && room.hasExtraBed
                ? prices.additional_price
                : 0;
          } else {
            delete response[r.id];
          }
        });
      }
    });

    res.status(200).json(response);
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};
