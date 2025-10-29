import { RequestHandler, Router } from "express";
import SpecialDays, { SpecialDaysModel } from "../models/special-days";

const router = Router();

export const createSpecialDay: RequestHandler = async (req, res) => {
    try {
        const specialDay = await SpecialDays.create(req.body);
        return res.status(201).json(specialDay);
    } catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const getAllSpecialDays: RequestHandler = async (req, res) => {
    try {
        const specialDays = await SpecialDays.findAll();
        return res.status(200).json(specialDays);
    } catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateSpecialDay: RequestHandler = async (req, res) => {
    try {
        const { id } = req.params;
        const specialDay = await SpecialDays.findByPk(id);

        if (!specialDay) {
            return res.status(404).json({
                message: 'Special day not found'
            })
        }

        specialDay.update(req.body)
        return res.status(200).json(specialDay);
    } catch (error) {
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteSpecialDay : RequestHandler = async (req, res) => {
    try {
        const { id } = req.params;

        const specialDay = await SpecialDays.findByPk(id);

        if (!specialDay) {
            return res.status(404).json({ message: 'Feriado no encontrado' });
        }

        await specialDay.destroy();

        res.status(200).json({ message: 'Feriado eliminado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al eliminar el Feriado' });
    }
};
