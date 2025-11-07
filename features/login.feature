Feature: Login flow

  Scenario: Successful login (example)
    Given I open the application
    When I login with username "demo" and password "demo"
    Then I should see "Automation Practice" on the page
