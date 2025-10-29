import { Request, RequestHandler, Response } from "express";
import { DatabaseError, Op } from "sequelize";
import Room from "../models/room";
import fs from "fs";
import path from "path";
import RoomAvailabilities from "../models/room-availabilities";

type GetRoomAvailabilitiesParams = {
  month: string;
  year: string;
};

type UpdateRoomAvailabilitiesParams = {
  room_id: number;
  availability_id: string;
  available_rooms: number;
};

interface UpdateRoomImageParams {
  room_id: number;
  image_data: string; // Base64 string
  file_extension: string;
}

export const getRoomAvailability = async (req: Request, res: Response) => {
  try {
    const { date } = req.params;

    const roomAvailabilities = await RoomAvailabilities.findAll({
      include: [
        {
          model: Room,
        },
      ],
      where: {
        availability_id: date,
      },
    });

    console.log(
      "=================================================",
      roomAvailabilities
    );
    res.status(200).json(roomAvailabilities);
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const getRoomAvailabilities = async (req: Request, res: Response) => {
  try {
    const { month, year } = req.query as unknown as GetRoomAvailabilitiesParams;

    const roomAvailabilities = await Room.findAll({
      include: [
        {
          model: RoomAvailabilities,
          where: {
            availability_id: {
              [Op.substring]: `${year}-${
                Number(month) > 9 ? month : "0" + month
              }`,
            },
          },
        },
      ],
    });
    res.status(200).json(roomAvailabilities);
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const updateRoomAvailability: RequestHandler = async (req, res) => {
  try {
    const { room_id, availability_id, available_rooms } =
      req.body as UpdateRoomAvailabilitiesParams;
    const availability = await RoomAvailabilities.findOne({
      where: { room_id: Number(room_id), availability_id: availability_id },
    });
    if (availability) {
      availability.available_rooms = Number(available_rooms);
      availability.save();
      res.status(200).json({
        message: "Success",
      });
    } else {
      res.status(404).json({
        message: "Availability not found",
      });
    }
  } catch (e: unknown) {
    const error = e as DatabaseError;
    res.status(500).json({
      message: error.message,
    });
  }
};

export const updateRoomImage: RequestHandler = async (req, res) => {
  try {
    console.log("================================");
    const { room_id, image_data, file_extension } =
      req.body as UpdateRoomImageParams;

    // Buscar la habitación en la base de datos
    const room = await Room.findByPk(Number(room_id));

    if (!room) {
      return res.status(404).json({
        message: "Habitación no encontrada",
      });
    }

    // Crear un nombre de archivo único
    const fileName = `room_${room_id}_${Date.now()}.${file_extension}`;
    const filePath =
      "/home/jahuel-pagos/htdocs/pagos.jahuel.cl/build/images/" + fileName;
    // Extraer los datos base64 (eliminar el prefijo "data:image/jpeg;base64,")
    const base64Data = image_data.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");

    fs.writeFile(filePath, base64Data, { encoding: "base64" }, (err) => {
      if (err) {
        console.error("Error writing file:", err);
      } else {
        console.log("File created successfully");
      }
    });

    // Asegurarse de que el directorio existe
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Guardar el archivo en el sistema de archivos
    fs.writeFileSync(filePath, buffer);

    // Actualizar la referencia en la base de datos
    const oldImage = room.image;
    room.image = fileName;
    await room.save();

    // Opcional: Eliminar la imagen anterior si existe y no es la imagen por defecto
    if (oldImage && oldImage !== "habitacion-clasica.jpg") {
      const oldImagePath = path.join(
        process.cwd(),
        "public",
        "images",
        oldImage
      );
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }

    res.status(200).json({
      message: "Imagen actualizada con éxito",
      image: fileName,
    });
  } catch (e: unknown) {
    const error = e as DatabaseError;
    console.error("Error al actualizar la imagen:", error);
    res.status(500).json({
      message: error.message || "Error al actualizar la imagen",
    });
  }
};
