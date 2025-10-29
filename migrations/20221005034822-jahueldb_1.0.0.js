'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('rooms', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        autoIncrement: true,
      },
      type: {
        type: Sequelize.STRING,
        unique: true,
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      image: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      pluralName: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.STRING,
      },
      min_occupants: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      max_occupants: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        defaultValue: true
      },
      can_add_rooms: {
        type: Sequelize.BOOLEAN,
        defaultValue: false
      }
    });

    await queryInterface.createTable('programs', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        autoIncrement: true,
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      image: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT
      },
      details: {
        type: Sequelize.TEXT
      },
      not_allowed: {
        type: Sequelize.TEXT
      },
      duration: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        defaultValue: true
      }
    })

    await queryInterface.createTable('days', {
      day_number: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        unique: true
      },
      day: {
        type: Sequelize.STRING,
        unique: true
      }
    })

    await queryInterface.createTable('availabilities', {
      date: {
        type: Sequelize.DATEONLY,
        unique: true,
        primaryKey: true
      },
    })

    await queryInterface.createTable('program_days', {
      program_id: {
        type: Sequelize.INTEGER,
        references: { model: 'programs', key: 'id' }
      },
      day_id: {
        type: Sequelize.INTEGER,
        references: { model: 'days', key: 'day_number' }
      },
    })

    await queryInterface.addConstraint('program_days', {
      fields: ['program_id', 'day_id'],
      type: 'primary key',
      name: 'programdays_pkey'
    });

    await queryInterface.createTable('program_availabilities', {
      program_id: {
        type: Sequelize.INTEGER,
        references: { model: 'programs', key: 'id' }
      },
      availability_id: {
        type: Sequelize.DATEONLY,
        references: { model: 'availabilities', key: 'date' }
      },
    })

    await queryInterface.addConstraint('program_availabilities', {
      fields: ['program_id', 'availability_id'],
      type: 'primary key',
      name: 'programavailabilities_pkey'
    });

    await queryInterface.createTable('room_availabilities', {
      room_id: {
        type: Sequelize.INTEGER,
        references: { model: 'rooms', key: 'id' }
      },
      availability_id: {
        type: Sequelize.DATEONLY,
        references: { model: 'availabilities', key: 'date' }
      },
      available_rooms: {
        type: Sequelize.INTEGER,
      }
    })

    await queryInterface.addConstraint('room_availabilities', {
      fields: ['room_id', 'availability_id'],
      type: 'primary key',
      name: 'roomavailabilities_pkey'
    });

    await queryInterface.createTable('program_rooms', {
      program_id: {
        type: Sequelize.INTEGER,
        references: { model: 'programs', key: 'id' }
      },
      room_id: {
        type: Sequelize.INTEGER,
        references: { model: 'rooms', key: 'id' }
      },
      additional_price: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      single_price: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      double_price: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
    })

    await queryInterface.addConstraint('program_rooms', {
      fields: ['program_id', 'room_id'],
      type: 'primary key',
      name: 'programrooms_pkey'
    });

    await queryInterface.createTable('reservations', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        autoIncrement: true,
      },
      name: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      phone: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      email: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      order_id: {
        type: Sequelize.STRING,
        unique: true,
        allowNull: false,
      },
      session_id: {
        type: Sequelize.STRING,
        unique: true,
        allowNull: false,
      },
      transaction_id: {
        type: Sequelize.STRING,
        unique: true,
        allowNull: false,
      },
      status: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'PENDING'
      },
      adults: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      children: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      infants: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      room_id: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
        references: { model: 'rooms', key: 'id' }
      },
      number_of_rooms: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      number_of_extra_beds: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      program_id: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
        references: { model: 'programs', key: 'id' }
      },
      total_price: {
        type: Sequelize.INTEGER,
        unique: false,
        allowNull: false,
      },
      start_date: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      end_date: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      room_configuration: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
      comment: {
        type: Sequelize.STRING,
        unique: false,
        allowNull: false,
      },
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('reservations');
    await queryInterface.dropTable('room_availabilities');
    await queryInterface.dropTable('program_availabilities');
    await queryInterface.dropTable('program_days');
    await queryInterface.dropTable('program_rooms');
    await queryInterface.dropTable('rooms');
    await queryInterface.dropTable('programs');
    await queryInterface.dropTable('availabilities');
    await queryInterface.dropTable('days');
  }
};
