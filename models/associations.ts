import { DataTypes } from 'sequelize';
import db from '../database/sequelize';
import Availability from "./availability";
import Day from "./day";
import Program from "./program";
import ProgramAvailabilities from "./program-availabilities";
import ProgramDays from "./program-days";
import ProgramRooms from "./program-rooms";
import Reservation from './reservation';
import Room from "./room";
import RoomAvailabilities from "./room-availabilities";


Program.belongsToMany(Room, {through : ProgramRooms, as: 'rooms', foreignKey: 'program_id'});
Room.belongsToMany(Program, {through : ProgramRooms, as: 'programs', foreignKey: 'room_id'});
Availability.belongsToMany(Program, {through: ProgramAvailabilities, as: 'programs', foreignKey: 'availability_id'});
Availability.belongsToMany(Room, {through: RoomAvailabilities, as: 'rooms', foreignKey: 'availability_id'});
Program.belongsToMany(Day, {through: ProgramDays, as: 'days', foreignKey: 'program_id'});
Program.belongsToMany(Availability, {through: ProgramAvailabilities, as: 'availabilities', foreignKey: 'program_id'});
Day.belongsToMany(Program, {through: ProgramDays, as: 'programs', foreignKey: 'day_id'});
Room.belongsToMany(Availability, {through: RoomAvailabilities, as: 'availabilities', foreignKey: 'room_id'});

// super many to many
Program.hasMany(ProgramAvailabilities, {foreignKey: 'program_id'});
ProgramAvailabilities.belongsTo(Program, {foreignKey: 'program_id'});

Availability.hasMany(RoomAvailabilities, {foreignKey: 'availability_id'});
RoomAvailabilities.belongsTo(Availability, {foreignKey: 'availability_id', });
Room.hasMany(RoomAvailabilities, {foreignKey: 'room_id'});
RoomAvailabilities.belongsTo(Room, {foreignKey: 'room_id'});

Program.hasMany(ProgramDays, {foreignKey: 'program_id'});
ProgramDays.belongsTo(Program, {foreignKey: 'program_id'});
Day.hasMany(ProgramDays, {foreignKey: 'day_id'});
ProgramDays.belongsTo(Day, {foreignKey: 'day_id'});

Program.hasMany(ProgramRooms, {foreignKey: 'program_id'});
ProgramRooms.belongsTo(Program, {foreignKey: 'program_id'});
Room.hasMany(ProgramRooms, {foreignKey: 'room_id'});
ProgramRooms.belongsTo(Room, {foreignKey: 'room_id'});

Program.hasMany(Reservation, {foreignKey: 'program_id'});
Room.hasMany(Reservation, {foreignKey: 'room_id'});
Reservation.belongsTo(Program, {foreignKey: 'program_id'});
Reservation.belongsTo(Room, {foreignKey: 'room_id'});


