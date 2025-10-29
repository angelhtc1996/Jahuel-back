import { RequestHandler } from "express";
import jwt from 'jsonwebtoken';
import User from "../models/user";
import 'dotenv/config';

export const authMiddleware: RequestHandler = async (req, res, next) => {
  try {
    const token = req.headers["x-auth-token"] as string;
    if (token) {
      const user = await User.findOne({ where: { token } });
      if (user) {
        jwt.verify(token, process.env.JWT_SIGNATURE!, (error, decoded) => {
          if(error){
            throw new Error('Invalid token')
          }
        });
      } else {
        throw new Error('No user for that token')
      }
    } else {
      throw new Error('No token sent')
    }
    next();
  } catch (e) {
    next(e);
  }
}