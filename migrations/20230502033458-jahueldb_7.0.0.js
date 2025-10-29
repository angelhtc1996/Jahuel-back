'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */

    queryInterface.addColumn('program_days', 'is_checkin_allowed', {
      type: Sequelize.BOOLEAN,
      defaultValue: true,
    })
    queryInterface.addColumn('program_days', 'is_checkout_allowed', {
      type: Sequelize.BOOLEAN,
      defaultValue: true,
    })
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
  }
};
