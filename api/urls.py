from django.urls import path
from .views import (
    RegisterView, LoginView, MeView,
    GroupListCreateView, GroupDeleteView, JoinGroupView,
    AddExpenseView, GroupExpensesView, HistoryView, SettleUpView
)

urlpatterns = [
    # Auth
    path('register/',              RegisterView.as_view(),          name='register'),
    path('login/',                 LoginView.as_view(),             name='login'),
    path('me/',                    MeView.as_view(),                name='me'),

    # Groups
    path('groups/',                GroupListCreateView.as_view(),   name='groups'),
    path('groups/<int:group_id>/', GroupDeleteView.as_view(),       name='group-delete'),
    path('groups/join/',           JoinGroupView.as_view(),         name='group-join'),

    # Transactions
    path('transactions/',                          AddExpenseView.as_view(),    name='add-expense'),
    path('groups/<int:group_id>/expenses/',        GroupExpensesView.as_view(), name='group-expenses'),
    path('groups/<int:group_id>/settle/',          SettleUpView.as_view(),      name='settle-up'),
    path('history/',                               HistoryView.as_view(),       name='history'),
]
