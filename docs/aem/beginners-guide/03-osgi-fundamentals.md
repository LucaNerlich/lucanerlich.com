---
title: "OSGi Fundamentals"
sidebar_label: "OSGi Fundamentals"
description: OSGi bundles, services, the component lifecycle, the Web Console, and configuration management in AEM.
slug: /aem/beginners-guide/osgi-fundamentals
tags: [aem, beginners]
keywords:
  - aem osgi
  - aem bundles
  - aem osgi services
  - aem web console
  - aem osgi configuration
sidebar_position: 3
order: 3
---

# OSGi Fundamentals

OSGi is the module system that manages all Java code in AEM. Every piece of Java - your code, AEM's code, third-party
libraries - runs inside an **OSGi bundle**. Understanding OSGi is essential for writing services, managing
configurations, and debugging.

## What is OSGi?

OSGi (Open Services Gateway initiative) is a specification for modular Java applications. In AEM, it is implemented by
**Apache Felix**.

Key concepts:

| Concept           | Description                                                                       |
|-------------------|-----------------------------------------------------------------------------------|
| **Bundle**        | A JAR file with special metadata. The unit of deployment                          |
| **Service**       | A Java interface registered in the service registry. Other bundles can look it up |
| **Component**     | A managed Java class that can provide services and consume other services         |
| **Configuration** | Key-value settings that can change a component's behavior without redeployment    |

```mermaid
flowchart TD
    Container["OSGi Container (Apache Felix)"]
    BundleA["Bundle A"]
    BundleB["Bundle B"]
    BundleC["Bundle C"]
    Registry["Service Registry"]

    Container --> BundleA
    Container --> BundleB
    Container --> BundleC
    BundleA -->|"Registers ServiceX"| Registry
    BundleB -->|"Looks up ServiceX"| Registry
    BundleC -->|"Registers ServiceY"| Registry
```

## Bundles

A bundle is a JAR file with OSGi metadata in its `MANIFEST.MF`:

```text
Bundle-SymbolicName: com.mysite.core
Bundle-Version: 1.0.0
Import-Package: org.apache.sling.api, javax.inject
Export-Package: com.mysite.core.models
```

In your Maven project, the `core/` module produces an OSGi bundle. The `maven-bundle-plugin` (or `bnd-maven-plugin`)
generates the manifest automatically.

### Bundle lifecycle

Every bundle goes through these states:

```mermaid
stateDiagram-v2
    [*] --> Installed: Install
    Installed --> Resolved: Dependencies satisfied
    Resolved --> Starting: Start
    Starting --> Active: Started
    Active --> Stopping: Stop
    Stopping --> Resolved: Stopped
    Resolved --> Installed: Update
    Active --> Active: Refresh
    Resolved --> [*]: Uninstall
```

| State         | Meaning                                                      |
|---------------|--------------------------------------------------------------|
| **Installed** | Bundle is in the container but dependencies are not resolved |
| **Resolved**  | All imports are satisfied; ready to start                    |
| **Active**    | Running - services are registered                           |
| **Stopping**  | Shutting down                                                |

If a bundle stays in **Installed** instead of **Active**, it has unresolved dependencies. The Web Console shows which
packages are missing.

## Services

Services are the primary way Java components communicate in OSGi. A service is:

1. A **Java interface** defining the contract
2. An **implementation class** registered in the service registry
3. **Consumers** that look up and use the service

### Declarative Services (DS)

Modern AEM development uses **OSGi Declarative Services** with annotations:

```java
package com.mysite.core.services;

public interface GreetingService {
    String greet(String name);
}
```

```java
package com.mysite.core.services.impl;

import com.mysite.core.services.GreetingService;
import org.osgi.service.component.annotations.Component;

@Component(service = GreetingService.class)
public class GreetingServiceImpl implements GreetingService {

    @Override
    public String greet(String name) {
        return "Hello, " + name + "!";
    }
}
```

The `@Component` annotation tells OSGi:

- This class is a **managed component**
- It provides the `GreetingService` **service interface**
- OSGi should create an instance, manage its lifecycle, and register it in the service registry

### Consuming services

Other services reference services using `@Reference`:

```java
import com.mysite.core.services.GreetingService;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Reference;

@Component(service = SomeOtherService.class)
public class SomeOtherServiceImpl implements SomeOtherService {

    @Reference
    private GreetingService greetingService;

    public void doSomething() {
        String message = greetingService.greet("AEM");
        // "Hello, AEM!"
    }
}
```

Other components reference services using `@OSGiService`:

```java
@Model(
    adaptables = SlingHttpServletRequest.class,
    defaultInjectionStrategy = DefaultInjectionStrategy.OPTIONAL)
public class GreetingModel {

    @OSGiService
    private GreetingService greetingService;

    private String message = "";

    @PostConstruct
    public void init() {
        if (greetingService != null) {
            message = greetingService.greet("AEM");
        }
    }

    public String getMessage() {
        return message;
    }
}
```

For Declarative Services components, `@Reference` participates in dependency satisfaction: if a mandatory referenced
service is not available, the DS component will not activate. In a Sling Model, `@OSGiService` looks up an OSGi service
when the model adapts. If the injection is optional, handle `null`; if it is required, the model fails to adapt.

### Service ranking

When multiple implementations of the same interface exist, OSGi uses **service ranking** to decide which one to inject:

```java
@Component(
    service = GreetingService.class,
    property = {
        "service.ranking:Integer=100"
    }
)
public class CustomGreetingServiceImpl implements GreetingService {
    // This implementation will be preferred over one with lower ranking
}
```

Higher ranking wins when a single service is selected (the default `@Reference` cardinality is **mandatory/unary** -
exactly one service). This is how you override AEM's default services - register your implementation with a higher
ranking.

You can also control cardinality and target filtering on `@Reference`:

```java
// Optional: component activates even if no implementation is available
@Reference(cardinality = ReferenceCardinality.OPTIONAL)
private GreetingService greetingService;

// Multiple: inject all implementations (List)
@Reference(cardinality = ReferenceCardinality.MULTIPLE)
private List<GreetingService> greetingServices;

// Target filter: select a specific implementation by property
@Reference(target = "(component.name=com.mysite.core.services.impl.CustomGreetingServiceImpl)")
private GreetingService greetingService;
```

## The Web Console

The OSGi Web Console is your debugging Swiss Army knife. Access it at:

```text
http://localhost:4502/system/console
```

Credentials: **admin / admin**.

### Key console pages

| Console                           | URL                           | What it shows                                                      |
|-----------------------------------|-------------------------------|--------------------------------------------------------------------|
| **Bundles**                       | `/system/console/bundles`     | All installed bundles and their states                             |
| **Components**                    | `/system/console/components`  | All DS components and their state (active, satisfied, unsatisfied) |
| **Services**                      | `/system/console/services`    | All registered services                                            |
| **Configuration**                 | `/system/console/configMgr`   | All OSGi configurations                                            |
| **Sling** > **Resource Resolver** | `/system/console/jcrresolver` | Test resource resolution                                           |
| **Sling** > **Log Support**       | `/system/console/slinglog`    | Configure logging                                                  |

### Debugging a bundle that will not start

1. Go to **Bundles** (`/system/console/bundles`)
2. Find your bundle (search for your `Bundle-SymbolicName`)
3. If it is in **Installed** (not Active), click it to see **unresolved imports**
4. The missing packages tell you which dependency is not available

Common causes:

- A required third-party library is not embedded in your bundle
- A package version mismatch between your code and what is available in AEM
- A missing AEM API dependency

### Testing resource resolution

The **Sling Resource Resolver** page lets you test how URLs resolve:

1. Go to `/system/console/jcrresolver`
2. Enter a URL (e.g., `/content/mysite/en/about.html`)
3. Click **Resolve** to see which resource the URL resolves to (use `/system/console/servletresolver` to see which script or servlet renders it)

This is invaluable for debugging "page not found" or "wrong component rendered" issues.

## OSGi Configurations

Configurations let you change service behavior without changing code. They ship as `.cfg.json` files in the `ui.config`
package and can vary by **run mode** (author, publish, dev, stage, prod).

### Configuration via annotations

Define configurable properties with `@ObjectClassDefinition` and `@AttributeDefinition`:

```java
package com.mysite.core.services.impl;

import org.osgi.service.metatype.annotations.AttributeDefinition;
import org.osgi.service.metatype.annotations.ObjectClassDefinition;

@ObjectClassDefinition(name = "Greeting Service Configuration")
public @interface GreetingServiceConfig {

    @AttributeDefinition(
        name = "Default Greeting",
        description = "The greeting prefix to use"
    )
    String greeting_prefix() default "Hello";

    @AttributeDefinition(
        name = "Enabled",
        description = "Whether the service is active"
    )
    boolean enabled() default true;
}
```

### Using configuration in a service

```java
import org.osgi.service.component.annotations.Activate;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.metatype.annotations.Designate;

@Component(service = GreetingService.class)
@Designate(ocd = GreetingServiceConfig.class)
public class GreetingServiceImpl implements GreetingService {

    private String prefix;
    private boolean enabled;

    @Activate
    protected void activate(GreetingServiceConfig config) {
        this.prefix = config.greeting_prefix();
        this.enabled = config.enabled();
    }

    @Override
    public String greet(String name) {
        if (!enabled) {
            return "";
        }
        return prefix + ", " + name + "!";
    }
}
```

The `@Activate` method is called when the component starts and receives the current configuration.

### Configuration files in the repository

In AEMaaCS, configurations are stored as `.cfg.json` files in the `ui.config` module:

```text
ui.config/src/main/content/jcr_root/apps/mysite/osgiconfig/
├── config/                          # All environments
│   └── com.mysite.core.services.impl.GreetingServiceImpl.cfg.json
├── config.author/                   # Author only
├── config.publish/                  # Publish only
├── config.dev/                      # Dev environment
├── config.stage/                    # Stage environment
└── config.prod/                     # Production
```

A configuration file:

```json
{
    "greeting.prefix": "Welcome",
    "enabled": true
}
```

> **Naming convention:** Notice that the annotation method `greeting_prefix()` maps to the config key `greeting.prefix`.
> OSGi converts underscores (`_`) in method names to periods (`.`) in configuration property names. A double underscore
> (`__`) maps to a single underscore. For example:
>
> | Method name         | Config property key |
> |---------------------|---------------------|
> | `greeting_prefix()` | `greeting.prefix`   |
> | `my__property()`    | `my_property`       |

### Run modes

Run modes determine which configurations are active. In AEMaaCS, runtime mode combinations are environment-specific (for
example, author vs publish plus environment tier), so think of these folders as selectors, not a strict inheritance tree:

| Run mode  | When active             |
|-----------|-------------------------|
| `author`  | On author instances     |
| `publish` | On publish instances    |
| `dev`     | Development environment |
| `stage`   | Stage environment       |
| `prod`    | Production environment  |

Configurations are not merged: for each PID, the file from the folder with the most matching run modes applies in full,
so a run-mode file must repeat every property it needs.

> **Tip:** Keep defaults in `config/`, and copy the complete file into a run-mode folder only where values differ
> (`config.author/`, `config.publish/`, `config.dev/`, `config.stage/`, `config.prod/`).

### Editing configurations in the Web Console

During development, you can edit configurations live:

1. Go to `/system/console/configMgr`
2. Search for your service name
3. Edit values and click **Save**

> **Important:** Web Console changes are written to the local repository and survive restarts, but they are not part of
> your code and are never deployed. For deployable configurations, use `.cfg.json` files in the `ui.config` module.

## Component lifecycle annotations

Beyond `@Activate`, OSGi supports several lifecycle annotations:

```java
@Component(service = MyService.class)
public class MyServiceImpl implements MyService {

    @Activate
    protected void activate(MyConfig config) {
        // Called when the component starts
        // Initialize resources, read config
    }

    @Modified
    protected void modified(MyConfig config) {
        // Called when the configuration changes at runtime
        // Update internal state without restart
    }

    @Deactivate
    protected void deactivate() {
        // Called when the component stops
        // Clean up resources
    }
}
```

| Annotation    | When called                                        |
|---------------|----------------------------------------------------|
| `@Activate`   | Component starts (all dependencies satisfied)      |
| `@Modified`   | Configuration changes while component is active    |
| `@Deactivate` | Component stops (bundle stopping, dependency lost) |

## How Sling Models relate to OSGi

Sling Models are **not** regular Declarative Services components (`@Component`). Instead, Sling Model metadata is
discovered by the Sling Models framework, which is itself provided via OSGi services:

```java
@Model(adaptables = Resource.class, adapters = MyModel.class)
public class MyModelImpl implements MyModel {
    // ...
}
```

In practice, your `core/` bundle still needs correct metadata and dependencies, because model discovery and adaptation run
inside the OSGi runtime.

## Troubleshooting checklist - bundle/service issues

| Symptom                                      | First check                                | Typical fix                                                 |
|----------------------------------------------|--------------------------------------------|-------------------------------------------------------------|
| Bundle stuck in `Installed`                  | `/system/console/bundles` imports/exports  | Add/fix dependency or package version                       |
| Component is unsatisfied                      | `/system/console/components` references     | Register missing service or loosen reference cardinality    |
| Config changes not applied                    | `/system/console/configMgr` PID and values | Fix PID/file name, verify run mode folder                  |
| Service implementation not the expected one   | `/system/console/services` ranking          | Adjust `service.ranking` and target filters                 |
| Works local SDK, fails in cloud               | Cloud logs + committed config files         | Move console-only edits into `ui.config` `.cfg.json`        |

## Common OSGi patterns in AEM

### Service interface + implementation

Always separate interface from implementation:

```text
com.mysite.core.services/
├── GreetingService.java          # Interface (exported)
└── impl/
    └── GreetingServiceImpl.java  # Implementation (not exported)
```

The interface is in a package that is **exported** by your bundle. The implementation is in an `impl` sub-package that
is **not exported**. This is clean encapsulation.

### Scheduler service

Run code on a schedule:

```java
@Component(
    service = Runnable.class,
    property = {
        "scheduler.expression=0 0 2 * * ?",  // Every day at 2 AM
        "scheduler.concurrent=false"
    }
)
public class DailyCleanupJob implements Runnable {

    @Override
    public void run() {
        // Cleanup logic
    }
}
```

### Event handler

React to OSGi events:

```java
@Component(
    service = EventHandler.class,
    property = {
        "event.topics=org/apache/sling/api/resource/Resource/CHANGED"
    }
)
public class ResourceChangeHandler implements EventHandler {

    @Override
    public void handleEvent(Event event) {
        String path = (String) event.getProperty("path");
        if (path != null) {
            // React to resource change at path
        }
    }
}
```

> **AEMaaCS note:** Classic replication events (`com/day/cq/replication/job/publish`) apply to AEM 6.5. In AEM as a
> Cloud Service, content distribution replaces classic replication and uses different event topics. For observing content
> changes, use Sling Resource Observation (`ResourceChangeListener`); the `org/apache/sling/api/resource/Resource/*` OSGi event topics used above are deprecated.

> For more advanced OSGi topics, see the [OSGi Configuration](/aem/backend/osgi-configuration) reference. For deeper
> coverage of the patterns introduced above,
> see [Sling Jobs and Schedulers](/aem/backend/sling-jobs), [Event Listeners and Handlers](/aem/backend/event-listener), [Servlets](/aem/backend/servlets),
> and [Filters](/aem/backend/filter). For environment-specific configuration beyond run modes,
> see [Context-Aware Configuration](/aem/backend/context-aware-configuration).

## Summary

You learned:

- **OSGi** is the module system managing all Java code in AEM
- **Bundles** are JARs with metadata - they have a lifecycle (installed, resolved, active)
- **Services** are registered in a service registry and injected with `@Reference`
- **Declarative Services** annotations (`@Component`, `@Reference`, `@Activate`) are the modern way to write OSGi code
- The **Web Console** at `/system/console` is essential for debugging
- **Configurations** are managed via `.cfg.json` files with run-mode-specific folders
- **Run modes** control which configs are active (author, publish, dev, stage, prod)
- Common patterns: service interface + impl, schedulers, event handlers

With the foundation covered (JCR, Sling, OSGi), we are ready to build our first AEM component.

## Official Documentation

- [OSGi Declarative Services Specification](https://docs.osgi.org/specification/osgi.cmpn/8.1.0/service.component.html) - `@Component`, `@Reference`, and `@Activate` spec
- [Apache Felix Configuration Admin](https://felix.apache.org/documentation/subprojects/apache-felix-config-admin.html) - underlying Config Admin service
- [AEM OSGi Configuration (AEMaaCS)](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/deploying/configuring-osgi) - cloud-specific deployment of OSGi configs
- [Apache Sling Service Authentication](https://sling.apache.org/documentation/the-sling-engine/service-authentication.html) - service users and the ServiceUserMapper

Next up: [Your First Component](./04-your-first-component.md) - component anatomy, creating a simple component, placing
it on a page, and understanding the component-dialog-model triad.
