from flask import Blueprint, jsonify, g, request
from sqlalchemy import func, extract
from app import db
from app.models.models import Expense, Receipt
from app.utils.auth import token_required
from datetime import datetime, date
import calendar

dashboard_bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')


@dashboard_bp.route('/summary', methods=['GET'])
@token_required
def get_dashboard_summary():
    try:
        user_id = g.current_user_id
        today = date.today()
        current_year = today.year
        current_month = today.month

        # Optional selected month filter (?month=YYYY-MM)
        month_param = (request.args.get('month') or '').strip()
        sel_year = None
        sel_month = None
        if month_param:
            try:
                parts = month_param.split('-')
                if len(parts) == 2:
                    y_val = int(parts[0])
                    m_val = int(parts[1])
                    if 1 <= m_val <= 12 and 1900 <= y_val <= 2100:
                        sel_year = y_val
                        sel_month = m_val
            except (ValueError, TypeError):
                sel_year = None
                sel_month = None

        # All-time total expenses
        total_expenses = db.session.query(
            func.coalesce(func.sum(Expense.total_amount), 0)
        ).filter(
            Expense.user_id == user_id
        ).scalar()

        # Total monthly expenses (current month)
        monthly_total = db.session.query(
            func.coalesce(func.sum(Expense.total_amount), 0)
        ).filter(
            Expense.user_id == user_id,
            extract('year', Expense.receipt_date) == current_year,
            extract('month', Expense.receipt_date) == current_month
        ).scalar()

        # Selected month expenses & transactions (if month filter is active)
        selected_month_total = None
        selected_month_transactions = None
        selected_month_label = None
        if sel_year is not None and sel_month is not None:
            selected_month_total = db.session.query(
                func.coalesce(func.sum(Expense.total_amount), 0)
            ).filter(
                Expense.user_id == user_id,
                extract('year', Expense.receipt_date) == sel_year,
                extract('month', Expense.receipt_date) == sel_month
            ).scalar()
            selected_month_transactions = Expense.query.filter(
                Expense.user_id == user_id,
                extract('year', Expense.receipt_date) == sel_year,
                extract('month', Expense.receipt_date) == sel_month
            ).count()
            selected_month_label = f'{calendar.month_name[sel_month]} {sel_year}'

        # Total receipts count
        total_receipts = Receipt.query.filter_by(user_id=user_id).count()

        # Total transactions (expenses) count
        total_transactions = Expense.query.filter_by(user_id=user_id).count()

        # Pending review count
        pending_review = Expense.query.filter_by(
            user_id=user_id,
            verification_status='needs_review'
        ).count()

        # Monthly expenses for last 6 months
        monthly_expenses = []
        for i in range(5, -1, -1):
            # Calculate month offset
            m = current_month - i
            y = current_year
            while m <= 0:
                m += 12
                y -= 1

            month_total = db.session.query(
                func.coalesce(func.sum(Expense.total_amount), 0)
            ).filter(
                Expense.user_id == user_id,
                extract('year', Expense.receipt_date) == y,
                extract('month', Expense.receipt_date) == m
            ).scalar()

            month_name = calendar.month_abbr[m]
            monthly_expenses.append({
                'month': f'{month_name} {y}',
                'label': f'{calendar.month_name[m]} {y}',
                'month_key': f'{y:04d}-{m:02d}',
                'year': y,
                'month_num': m,
                'total': float(month_total) if month_total else 0.0
            })

        # Recent transactions (last 5, filtered if month selected)
        recent_query = Expense.query.filter_by(user_id=user_id)
        if sel_year is not None and sel_month is not None:
            recent_query = recent_query.filter(
                extract('year', Expense.receipt_date) == sel_year,
                extract('month', Expense.receipt_date) == sel_month
            )
        recent_transactions = recent_query.order_by(
            Expense.created_at.desc()
        ).limit(5).all()

        # Category breakdown (filtered if month selected)
        cat_query = db.session.query(
            Expense.category,
            func.sum(Expense.total_amount).label('total'),
            func.count(Expense.id).label('count')
        ).filter(
            Expense.user_id == user_id
        )
        if sel_year is not None and sel_month is not None:
            cat_query = cat_query.filter(
                extract('year', Expense.receipt_date) == sel_year,
                extract('month', Expense.receipt_date) == sel_month
            )
        category_data = cat_query.group_by(Expense.category).all()

        category_breakdown = []
        for cat_name, total, count in category_data:
            category_breakdown.append({
                'category': cat_name or 'Other',
                'total': float(total) if total else 0.0,
                'count': count
            })
        category_breakdown.sort(key=lambda x: x['total'], reverse=True)

        return jsonify({
            'total_expenses': float(total_expenses) if total_expenses else 0.0,
            'total_monthly_expenses': float(monthly_total) if monthly_total else 0.0,
            'selected_month': f'{sel_year:04d}-{sel_month:02d}' if (sel_year and sel_month) else None,
            'selected_month_label': selected_month_label,
            'selected_month_expenses': float(selected_month_total) if selected_month_total is not None else None,
            'selected_month_transactions': selected_month_transactions,
            'total_receipts': total_receipts,
            'total_transactions': total_transactions,
            'pending_review': pending_review,
            'monthly_expenses': monthly_expenses,
            'recent_transactions': [t.to_dict() for t in recent_transactions],
            'category_breakdown': category_breakdown
        }), 200

    except Exception as e:
        return jsonify({'error': f'Failed to load dashboard: {str(e)}'}), 500
