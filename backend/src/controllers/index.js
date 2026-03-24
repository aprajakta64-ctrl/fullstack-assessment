const EventReconciler = require('../services/reconciler');

// Initialize reconciler
let reconciler = null;

const initializeReconciler = () => {
  if (!reconciler) {
    reconciler = new EventReconciler();
    reconciler.reconcile();
    console.log('Event reconciler initialized');
  }
};

const getReconciledMeetings = (req, res) => {
  try {
    initializeReconciler();
    
    const meetings = reconciler.getMeetings();
    const stats = reconciler.getStats();
    
    res.json({
      success: true,
      data: meetings,
      stats: stats,
      message: `Successfully reconciled ${meetings.length} meetings`,
    });
  } catch (error) {
    console.error('Error retrieving reconciled meetings:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

const getStats = (req, res) => {
  try {
    initializeReconciler();
    const stats = reconciler.getStats();
    
    res.json({
      success: true,
      stats: stats,
    });
  } catch (error) {
    console.error('Error retrieving stats:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

const getData = (req, res) => {
  res.json({ message: 'Data retrieved successfully' });
};

module.exports = {
  getReconciledMeetings,
  getStats,
  getData,
};
