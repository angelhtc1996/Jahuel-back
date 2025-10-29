import { RequestHandler } from "express-serve-static-core";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/user";
import "dotenv/config";

type UserParams = {
  username: string;
  password: string;
};

export const authenticate: RequestHandler = async (req, res) => {
  try {
    const { username, password } = req.body as UserParams;
    console.log(username);
    console.log(password);
    const user = await User.findByPk(username);
    if (user) {
      // check user password with hashed password stored in the database
      const validPassword = password === user.password; //to be hashed
      if (validPassword) {
        const token = jwt.sign(
          { username, admin: true },
          process.env.JWT_SIGNATURE!,
          {
            expiresIn: "7d",
          }
        );
        user.token = token;
        user.save();
        res.status(200).json({ token });
      } else {
        res.status(400).json({ error: "Invalid Username or Password" });
      }
    } else {
      res.status(400).json({ error: "Invalid Username or Password" });
    }
  } catch (e) {
    console.log(e);
    res.status(500).json({
      message: "Algo salió mal, intente nuevamente más tarde",
    });
  }
};

export const validate: RequestHandler = async (req, res) => {
  try {
    const { token }: { token: string } = req.body;
    if (token) {
      const user = await User.findOne({ where: { token } });
      if (user) {
        jwt.verify(token, process.env.JWT_SIGNATURE!, (error, decoded) => {
          if (error) {
            res.status(400).json({
              message: "Invalid token",
            });
          } else {
            res.status(200).json({
              message: "Ok",
              username: decoded,
            });
          }
        });
      } else {
        res.status(404).json({
          message: "No user for that token",
        });
      }
    } else {
      res.status(404).json({
        message: "No token sent",
      });
    }
  } catch (e) {
    console.log(e);
    res.status(500).json({
      message: "Algo salió mal, intente nuevamente más tarde",
    });
  }
};
