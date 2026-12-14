from flask import Blueprint, request, jsonify, g, send_file
from sqlalchemy import func
from app import db
from app.models.models import Expense, Receipt
from app.utils.auth import token_required
from app.services.export_service import export_tax_summary, export_liquidation_report
from datetime import datetime

reports_bp = Blueprint('reports', __name__, url_prefix='/api/reports')


def _build_tax_summary_data(user_id, date_from=None, date_to=None):
    """Aggregate BIR tax breakdown and receipt count for the optional date range."""
    tax_query = db.session.query(
        func.coalesce(func.sum(Expense.total_amount), 0).label('total_expenses'),
        func.coalesce(func.sum(Expense.vat_amount), 0).label('total_vat'),
        func.coalesce(func.sum(Expense.vatable_sales), 0).label('vatable_sales'),
        func.coalesce(func.sum(Expense.vat_exempt_sales), 0).label('vat_exempt_sales'),
        func.coalesce(func.sum(Expense.non_vat_sales), 0).label('non_vat_sales'),
    ).filter(
        Expense.user_id == user_id
    )
    filtered_expenses = Expense.query.filter_by(user_id=user_id)
    has_date_filter = False

    if date_from:
        try:
            from_date = datetime.strptime(date_from, '%Y-%m-%d').date()
            tax_query = tax_query.filter(Expense.receipt_date >= from_date)
            filtered_expenses = filtered_expenses.filter(Expense.receipt_date >= from_date)
            has_date_filter = True
        except ValueError:
            pass

    if date_to:
        try:
            to_date = datetime.strptime(date_to, '%Y-%m-%d').date()
            tax_query = tax_query.filter(Expense.receipt_date <= to_date)
            filtered_expenses = filtered_expenses.filter(Expense.receipt_date <= to_date)
            has_date_filter = True
        except ValueError:
            pass

    result = tax_query.first()
    receipt_count = filtered_expenses.count() if has_date_filter else Receipt.query.filter_by(user_id=user_id).count()

    return {
        'total_expenses': float(result.total_expenses) if result.total_expenses else 0.0,
        'total_vat': float(result.total_vat) if result.total_vat else 0.0,
        'vatable_sales': float(result.vatable_sales) if result.vatable_sales else 0.0,
        'vat_exempt_sales': float(result.vat_exempt_sales) if result.vat_exempt_sales else 0.0,
        'non_vat_sales': float(result.non_vat_sales) if result.non_vat_sales else 0.0,
        'receipt_count': receipt_count
    }


@reports_bp.route('/tax-summary', methods=['GET'])
@token_required
def get_tax_summary():
    try:
        date_from = request.args.get('date_from', None)
        date_to = request.args.get('date_to', None)
        tax_data = _build_tax_summary_data(g.current_user_id, date_from=date_from, date_to=date_to)
        return jsonify(tax_data), 200

    except Exception as e:
        return jsonify({'error': f'Failed to generate tax summary: {str(e)}'}), 500


@reports_bp.route('/tax-summary/export', methods=['GET'])
@token_required
def export_tax_summary_excel():
    try:
        date_from = request.args.get('date_from', None)
        date_to = request.args.get('date_to', None)
        tax_data = _build_tax_summary_data(g.current_user_id, date_from=date_from, date_to=date_to)

        buffer = export_tax_summary(tax_data)

        return send_file(
            buffer,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name=f'ReceiptAI_TaxSummary_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        )

    except Exception as e:
        return jsonify({'error': f'Failed to export tax summary: {str(e)}'}), 500


def _build_liquidation_payload(user_id, category=None, date_from=None, date_to=None):
    base_query = Expense.query.filter_by(user_id=user_id)

    if date_from:
        try:
            from_date = datetime.strptime(date_from, '%Y-%m-%d').date()
            base_query = base_query.filter(Expense.receipt_date >= from_date)
        except ValueError:
            pass

    if date_to:
        try:
            to_date = datetime.strptime(date_to, '%Y-%m-%d').date()
            base_query = base_query.filter(Expense.receipt_date <= to_date)
        except ValueError:
            pass

    # Group totals across all matching expenses (for category cards)
    all_for_groups = base_query.all()
    group_map = {}
    for exp in all_for_groups:
        cat = exp.category or 'Other'
        if cat not in group_map:
            group_map[cat] = {
                'category': cat,
                'total_amount': 0.0,
                'vat_amount': 0.0,
                'vatable_sales': 0.0,
                'receipt_count': 0,
                'verified_count': 0,
            }
        g_entry = group_map[cat]
        g_entry['total_amount'] += float(exp.total_amount or 0)
        g_entry['vat_amount'] += float(exp.vat_amount or 0)
        g_entry['vatable_sales'] += float(exp.vatable_sales or 0)
        g_entry['receipt_count'] += 1
        if exp.verification_status == 'verified':
            g_entry['verified_count'] += 1

    groups = sorted(
        [
            {
                **v,
                'total_amount': round(v['total_amount'], 2),
                'vat_amount': round(v['vat_amount'], 2),
                'vatable_sales': round(v['vatable_sales'], 2),
            }
            for v in group_map.values()
        ],
        key=lambda x: x['total_amount'],
        reverse=True
    )

    filtered_query = base_query
    if category:
        filtered_query = filtered_query.filter(Expense.category == category)

    items = filtered_query.order_by(
        Expense.receipt_date.desc(),
        Expense.created_at.desc()
    ).all()
    item_dicts = [e.to_dict() for e in items]

    total_amount = round(sum(i['total_amount'] for i in item_dicts), 2)
    total_vat = round(sum(i['vat_amount'] for i in item_dicts), 2)
    vatable_sales = round(sum(i['vatable_sales'] for i in item_dicts), 2)
    vat_exempt_sales = round(sum(i['vat_exempt_sales'] for i in item_dicts), 2)
    non_vat_sales = round(sum(i['non_vat_sales'] for i in item_dicts), 2)

    return {
        'category': category or '',
        'total_amount': total_amount,
        'total_vat': total_vat,
        'vatable_sales': vatable_sales,
        'vat_exempt_sales': vat_exempt_sales,
        'non_vat_sales': non_vat_sales,
        'item_count': len(item_dicts),
        'groups': groups,
        'items': item_dicts,
    }


@reports_bp.route('/liquidation', methods=['GET'])
@token_required
def get_liquidation_report():
    try:
        category = (request.args.get('category') or '').strip() or None
        date_from = request.args.get('date_from', None)
        date_to = request.args.get('date_to', None)

        payload = _build_liquidation_payload(
            g.current_user_id,
            category=category,
            date_from=date_from,
            date_to=date_to
        )
        return jsonify(payload), 200
    except Exception as e:
        return jsonify({'error': f'Failed to load liquidation report: {str(e)}'}), 500


@reports_bp.route('/liquidation/export', methods=['GET'])
@token_required
def export_liquidation_excel():
    try:
        category = (request.args.get('category') or '').strip() or None
        date_from = request.args.get('date_from', None)
        date_to = request.args.get('date_to', None)
        title = (request.args.get('title') or '').strip() or None
        budget_raw = request.args.get('budget', None)

        budget = None
        if budget_raw not in (None, ''):
            try:
                budget = float(budget_raw)
            except (TypeError, ValueError):
                budget = None

        payload = _build_liquidation_payload(
            g.current_user_id,
            category=category,
            date_from=date_from,
            date_to=date_to
        )
        payload['budget'] = budget
        payload['title'] = title

        buffer = export_liquidation_report(payload)
        safe_cat = (category or 'All').replace(' ', '_')
        return send_file(
            buffer,
            mimetype='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            as_attachment=True,
            download_name=f'Resibo_Liquidation_{safe_cat}_{datetime.now().strftime("%Y%m%d_%H%M%S")}.xlsx'
        )
    except Exception as e:
        return jsonify({'error': f'Failed to export liquidation report: {str(e)}'}), 500
