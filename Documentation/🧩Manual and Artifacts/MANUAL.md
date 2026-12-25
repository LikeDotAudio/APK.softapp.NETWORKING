# Manual: Switch Manager

This manual uses Simplified Technical English.

## Purpose

The Switch Manager shows and changes network switches. It gives views of Netgear M4350 switches and a MIB view for other SNMP switches.

## Before you start

- For live switches, open the page from the APK.audio OS, which has the OsApi server.
- For the MIB view, run PLUGIN.SNMP.
- Without a server, the page shows the inventory file with simulated values.

## Start

1. Open the Networking menu.
2. Select Switch, then Switch Manager.
3. Select a switch button in the top bar, or All Switches.

## Read a switch

1. Select a view in the left column.
2. Wait for the data.
3. Press Refresh to ask the switch again.
4. Select Auto-refresh to keep the view current.

The line at the top of a view says where the data came from: the bus or HTTP.

A switch button with a dashed frame and a `~` sign is an assumption. Nothing logged into it. A simulation supplies its values.

## Change a switch

1. Press an edit button in a view.
2. Change the value.
3. Read the old value and the new value in the dialog.
4. Press PUSH, or press Cancel.
5. Look at the Push Log view.

WARNING: PUSH changes a real switch. A wrong change can stop audio and control traffic. Read the dialog first.

For an assumed switch, the dialog says SIMULATED. Nothing leaves the browser.

## Add or remove a switch

1. Select Manage Switches.
2. Press "+ Add Switch" and give a host or IP address.
3. Press "Remove" to delete a row.

CAUTION: The server writes the inventory file. Without a server, edit `SWITCH/config/switches.json` yourself.

## Screens

Both pictures use an example inventory with documentation addresses (192.0.2.0/24). A simulation supplies the values.

![Port map of an assumed switch](../%F0%9F%93%B8Shots/port-map.png)

![Manage Switches view](../%F0%9F%93%B8Shots/manage.png)

## Troubleshooting

| Problem | Cause | Action |
|---|---|---|
| A table view shows a title and Export, but no table | The slot uses the CSS class that the shared table hides. | See Limits. |
| The switches are dashed | The server does not answer. | Open the page from the OS. |
| "Could not reach the inventory" | There is no server and no inventory file. | Check the server, or add a switch. |
| A TRENDnet switch shows "NOT ASKED" | This page reads only Netgear over REST. | Use the MIB view, or the TRENDnet agent. |
| The MIB view shows an error | PLUGIN.SNMP or the switch does not answer. | Check the plugin and the switch address. |
| The bus line says HTTP | No agent publishes this value. | This is normal for Ports, VLANs, LAG and QoS. |

## Limits

- On 2026-12-24 the tables in the views are not visible. `SWITCH/js/tables.js:176` puts each table in an element of class `apk-table-host`. `SWITCH/vendor/apk-table/apk-table.css:62` sets that class to `display: none`. The port map and the Manage view are not tables, so they show.
- Only Netgear M4350 switches have the REST views.
- The tests run by hand: `node --test SWITCH/test/*.test.js`.
