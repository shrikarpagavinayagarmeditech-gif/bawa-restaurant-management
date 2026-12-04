
import prisma from "../../models/prisma.js";

/*
|--------------------------------------------------------------------------
| GET AUTHENTICATED RESTAURANT
|--------------------------------------------------------------------------
*/
const getRestaurantId = (req) => {
  return req.user?.restaurantId || null;
};


const getBranchUserId = (req) => {
  if (req.user?.role !== "BRANCH") return null;
  return req.user?.branchId || null;
};

const getEffectiveBranchId = (req, requestedBranchId) => {
  return getBranchUserId(req) || requestedBranchId;
};


/*
|--------------------------------------------------------------------------
| VALIDATE BRANCH OWNERSHIP
|--------------------------------------------------------------------------
*/
const getRestaurantBranch = async (branchId, restaurantId) => {
  return prisma.branch.findFirst({
    where: {
      id: branchId,
      restaurantId,
      active: true,
    },
  });
};

/*
|--------------------------------------------------------------------------
| CREATE EXPENSE
|--------------------------------------------------------------------------
*/
export const createExpense = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const { category, amount, date } = req.body;
    const branchId = getEffectiveBranchId(req, req.body.branchId);

    if (!branchId) {
      return res.status(403).json({
        success: false,
        message: "Branch access not assigned",
      });
    }

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: "Branch is required",
      });
    }

    if (typeof category !== "string" || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: "Expense category is required",
      });
    }

    const numericAmount = Number(amount);

    if (
      amount === undefined ||
      amount === null ||
      amount === "" ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    const expenseDate = new Date(date);

    if (!date || Number.isNaN(expenseDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Valid date is required",
      });
    }

    // Verify that the branch belongs to this restaurant
    const branch = await getRestaurantBranch(
      branchId,
      restaurantId
    );

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Active branch not found in your restaurant",
      });
    }

    const expense = await prisma.expense.create({
      data: {
        branchId,
        category: category.trim(),
        amount: numericAmount,
        date: expenseDate,
      },
      include: {
        branch: true,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Expense created successfully",
      data: expense,
    });
  } catch (error) {
    console.error("CREATE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create expense",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET ALL EXPENSES
|--------------------------------------------------------------------------
*/
export const getExpenses = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const { branchId, from, to, category } = req.query;

    // Every query is restricted to the authenticated restaurant
    const where = {
      branch: {
        is: {
          restaurantId,
        },
      },
    };

    const assignedBranchId = getBranchUserId(req);

    if (assignedBranchId) {
      where.branchId = assignedBranchId;
    }

    if (branchId && !assignedBranchId) {
      // Confirm requested branch belongs to this restaurant
      const branch = await prisma.branch.findFirst({
        where: {
          id: branchId,
          restaurantId,
        },
      });

      if (!branch) {
        return res.status(404).json({
          success: false,
          message: "Branch not found",
        });
      }

      where.branchId = branchId;
    }

    if (category) {
      where.category = {
        contains: category,
      };
    }

    if (from || to) {
      where.date = {};

      if (from) {
        const startDate = new Date(`${from}T00:00:00`);

        if (Number.isNaN(startDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid start date",
          });
        }

        where.date.gte = startDate;
      }

      if (to) {
        const endDate = new Date(`${to}T00:00:00`);

        if (Number.isNaN(endDate.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Invalid end date",
          });
        }

        endDate.setDate(endDate.getDate() + 1);
        where.date.lt = endDate;
      }
    }

    const expenses = await prisma.expense.findMany({
      where,
      include: {
        branch: true,
      },
      orderBy: {
        date: "desc",
      },
    });

    const totalAmount = expenses.reduce(
      (sum, expense) => sum + Number(expense.amount),
      0
    );

    return res.status(200).json({
      success: true,
      data: expenses,
      totalAmount,
      count: expenses.length,
    });
  } catch (error) {
    console.error("GET EXPENSES ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch expenses",
    });
  }
};

/*
|--------------------------------------------------------------------------
| GET EXPENSE BY ID
|--------------------------------------------------------------------------
*/
export const getExpenseById = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const expense = await prisma.expense.findFirst({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
        ...(getBranchUserId(req)
          ? { branchId: getBranchUserId(req) }
          : {}),
      },
      include: {
        branch: true,
      },
    });

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: expense,
    });
  } catch (error) {
    console.error("GET EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch expense",
    });
  }
};

/*
|--------------------------------------------------------------------------
| UPDATE EXPENSE
|--------------------------------------------------------------------------
*/
export const updateExpense = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    const { category, amount, date } = req.body;
    const branchId = getEffectiveBranchId(req, req.body.branchId);

    if (!branchId) {
      return res.status(403).json({
        success: false,
        message: "Branch access not assigned",
      });
    }

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    // Find expense only inside authenticated restaurant
    const existingExpense = await prisma.expense.findFirst({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
        ...(getBranchUserId(req)
          ? { branchId: getBranchUserId(req) }
          : {}),
      },
    });

    if (!existingExpense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found",
      });
    }

    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: "Branch is required",
      });
    }

    if (typeof category !== "string" || !category.trim()) {
      return res.status(400).json({
        success: false,
        message: "Expense category is required",
      });
    }

    const numericAmount = Number(amount);

    if (
      amount === undefined ||
      amount === null ||
      amount === "" ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    const expenseDate = new Date(date);

    if (!date || Number.isNaN(expenseDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Valid date is required",
      });
    }

    // Prevent moving an expense to another restaurant's branch
    const branch = await getRestaurantBranch(
      branchId,
      restaurantId
    );

    if (!branch) {
      return res.status(404).json({
        success: false,
        message: "Active branch not found in your restaurant",
      });
    }

    const result = await prisma.expense.updateMany({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
      },
      data: {
        branchId,
        category: category.trim(),
        amount: numericAmount,
        date: expenseDate,
      },
    });

    if (result.count === 0) {
      return res.status(404).json({
        success: false,
        message: "Expense not found",
      });
    }

    const expense = await prisma.expense.findFirst({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
      },
      include: {
        branch: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully",
      data: expense,
    });
  } catch (error) {
    console.error("UPDATE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update expense",
    });
  }
};

/*
|--------------------------------------------------------------------------
| DELETE EXPENSE
|--------------------------------------------------------------------------
*/
export const deleteExpense = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    const { id } = req.params;

    if (!restaurantId) {
      return res.status(403).json({
        success: false,
        message: "Restaurant access not assigned",
      });
    }

    const expense = await prisma.expense.findFirst({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
        ...(getBranchUserId(req)
          ? { branchId: getBranchUserId(req) }
          : {}),
      },
    });

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found",
      });
    }

    await prisma.expense.deleteMany({
      where: {
        id,
        branch: {
          is: {
            restaurantId,
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully",
    });
  } catch (error) {
    console.error("DELETE EXPENSE ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete expense",
    });
  }
};
