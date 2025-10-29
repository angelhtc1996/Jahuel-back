'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */
    await queryInterface.sequelize.transaction(t => {
      return Promise.all([
        queryInterface.addColumn('reservations', 'createdAt', {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW
        }, { transaction: t }),
        queryInterface.addColumn('reservations', 'updatedAt', {
          type: Sequelize.DATE,
          defaultValue: Sequelize.NOW
        }, { transaction: t })
      ]);
    });

    await queryInterface.dropTable('program_rooms');
   
    await queryInterface.createTable('program_rooms', {
      program_id: {
        type: Sequelize.INTEGER,
        references: { model: 'programs', key: 'id' }
      },
      room_id: {
        type: Sequelize.INTEGER,
        references: { model: 'rooms', key: 'id' }
      },
      start_date: {
        type: Sequelize.DATE,
      },
      end_date: {
        type: Sequelize.DATE,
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
      fields: ['program_id', 'room_id', 'start_date', 'end_date'],
      type: 'primary key',
      name: 'programrooms_pkey'
    });
  },

  async down(queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
  }
};
