import { Request, Response } from 'express';
import Coupon from '../models/coupon';
import { Op } from 'sequelize';

export const createCoupon = async (req: Request, res: Response) => {
  try {
    const { code, discount, start_date, end_date, program_id } = req.body;

    const coupon = await Coupon.create({ code, discount, start_date, end_date, program_id });

    res.status(201).json({ coupon });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al crear el cupón' });
  }
};

export const getCoupons = async (_req: Request, res: Response) => {
  try {
    const coupons = await Coupon.findAll();

    res.status(200).json({ coupons });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener los cupones' });
  }
};

export const getCouponByCode = async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    const {start_date, end_date, program_id} = req.query;

    if(!program_id){
      return res.status(404).json({message: 'Debe especificar un program_id'})
    }

    const coupon = await Coupon.findOne({
      where: {
        code: {
          [Op.eq]: code
        },
        program_id: program_id as string,
        start_date: {
          [Op.lte]: start_date as string
        },
        end_date: {
          [Op.gte]: end_date as string
        }
      }
    });

    if (!coupon) {
      return res.status(404).json({ message: 'Cupón no encontrado' });
    }

    res.status(200).json({ coupon });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al obtener el cupón' });
  }
};

export const updateCoupon = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { code, discount, start_date, end_date } = req.body;

    const coupon = await Coupon.findByPk(id);

    if (!coupon) {
      return res.status(404).json({ message: 'Cupón no encontrado' });
    }

    await coupon.update({ code, discount, start_date, end_date });

    res.status(200).json({ coupon });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al actualizar el cupón' });
  }
};

export const deleteCoupon = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const coupon = await Coupon.findByPk(id);

    if (!coupon) {
      return res.status(404).json({ message: 'Cupón no encontrado' });
    }

    await coupon.destroy();

    res.status(200).json({ message: 'Cupón eliminado correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al eliminar el cupón' });
  }
};