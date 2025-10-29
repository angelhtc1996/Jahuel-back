'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
    //  */
    // await queryInterface.removeConstraint('program_availabilities', 'program_availabilities_ibfk_1');
    // await queryInterface.removeConstraint('program_availabilities', 'program_availabilities_ibfk_2');

    await queryInterface.dropTable('program_availabilities')

    await queryInterface.createTable('program_availabilities', {
      program_id: {
        type: Sequelize.INTEGER,
        references: { model: 'programs', key: 'id' }
      },
      start: {
        type: Sequelize.STRING,
      },
      end: {
        type: Sequelize.DATEONLY,
      },
    })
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
